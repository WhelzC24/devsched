import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { filterPushRecipients } from './admission.ts';

/**
 * Webhook target for the `notifications` AFTER INSERT trigger
 * (private.notify_push_webhook). Fires on every notification insert
 * (broadcast or per-user) and fans the message out as Web Push
 * notifications to opted-in subscribers.
 */

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

/** Constant-time string comparison to avoid header-timing side channels. */
function timingSafeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const bufA = encoder.encode(a);
  const bufB = encoder.encode(b);
  // Always compare against a fixed-length buffer so the loop length never
  // leaks whether `a` and `b` differ in length.
  const len = Math.max(bufA.length, bufB.length, 1);
  let diff = bufA.length ^ bufB.length;
  for (let i = 0; i < len; i++) {
    const byteA = i < bufA.length ? bufA[i] : 0;
    const byteB = i < bufB.length ? bufB[i] : 0;
    diff |= byteA ^ byteB;
  }
  return diff === 0;
}

async function getVaultSecret(name: string): Promise<string | null> {
  const { data, error } = await admin
    .rpc("get_push_vault_secret", { secret_name: name })
    .returns<string | null>();
  if (error || typeof data !== "string") return null;
  return data;
}

/** Reads the WebPushError.statusCode a caught send failure may carry. */
function getStatusCode(err: unknown): number | undefined {
  if (typeof err !== "object" || err === null || !("statusCode" in err)) {
    return undefined;
  }
  const statusCode = err.statusCode;
  return typeof statusCode === "number" ? statusCode : undefined;
}

interface NotificationRecord {
  id: string;
  user_id: string | null;
  type: string;
  title: string;
  message: string;
  link: string | null;
  audience?: string | null;
}

interface WebhookPayload {
  type: string;
  table: string;
  record: NotificationRecord;
}

function isValidPayload(body: unknown): body is WebhookPayload {
  if (typeof body !== "object" || body === null) return false;
  if (!("type" in body) || typeof body.type !== "string") return false;
  if (!("table" in body) || typeof body.table !== "string") return false;
  if (!("record" in body)) return false;

  const record = body.record;
  if (typeof record !== "object" || record === null) return false;
  if (!("id" in record) || typeof record.id !== "string") return false;
  if (
    !("user_id" in record) ||
    (record.user_id !== null && typeof record.user_id !== "string")
  ) {
    return false;
  }
  if (!("type" in record) || typeof record.type !== "string") return false;
  if (!("title" in record) || typeof record.title !== "string") return false;
  if (!("message" in record) || typeof record.message !== "string") {
    return false;
  }
  if (
    "link" in record && record.link !== null && record.link !== undefined &&
    typeof record.link !== "string"
  ) {
    return false;
  }
  if (
    "audience" in record && record.audience !== null &&
    record.audience !== undefined && typeof record.audience !== "string"
  ) {
    return false;
  }
  return true;
}

interface NotificationSettingsRow {
  user_id: string;
  push_enabled: boolean;
  prefs: Record<string, boolean>;
}

interface PushSubscriptionRow {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const providedSecret = req.headers.get("X-Webhook-Secret");
  const expectedSecret = await getVaultSecret("devsched_push_webhook_secret");
  if (
    !providedSecret ||
    !expectedSecret ||
    !timingSafeEqual(providedSecret, expectedSecret)
  ) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!isValidPayload(body)) {
    return Response.json({ error: "Invalid payload shape" }, {
      status: 400,
    });
  }

  const { record } = body;

  // 1. Resolve target user ids.
  let targetUserIds: string[] = [];
  if (record.user_id) {
    targetUserIds = [record.user_id];
  } else {
    let query = admin.from("profiles").select("id");
    if (record.audience === "students") {
      query = query.eq("role", "student");
    } else if (record.audience === "instructors") {
      query = query.eq("role", "instructor");
    }
    // 'all', null, or missing audience -> every profile, no extra filter.
    const { data, error } = await query.returns<{ id: string }[]>();
    if (error) {
      console.error("Failed to resolve broadcast audience:", error);
      return Response.json({ sent: 0, pruned: 0, skipped: 0 }, {
        status: 200,
      });
    }
    targetUserIds = (data ?? []).map((profile) => profile.id);
  }

  try {
    targetUserIds = await filterPushRecipients((name, args) => admin.rpc(name, args), targetUserIds, record);
  } catch {
    return Response.json({ error: 'Recipient admission is unavailable' }, { status: 503 });
  }
  if (targetUserIds.length === 0) {
    return Response.json({ sent: 0, pruned: 0, skipped: 0 }, { status: 200 });
  }

  // 2. Per-type opt-in gate.
  const { data: settingsRows, error: settingsError } = await admin
    .from("notification_settings")
    .select("user_id, push_enabled, prefs")
    .in("user_id", targetUserIds)
    .returns<NotificationSettingsRow[]>();
  if (settingsError) {
    console.error("Failed to load notification_settings:", settingsError);
  }
  const settingsByUser = new Map(
    (settingsRows ?? []).map((row) => [row.user_id, row]),
  );

  const allowedUserIds: string[] = [];
  let skipped = 0;
  for (const userId of targetUserIds) {
    const settings = settingsByUser.get(userId);
    const gateOpen = settings !== undefined && settings.push_enabled &&
      settings.prefs[record.type] !== false;
    if (gateOpen) {
      allowedUserIds.push(userId);
    } else {
      skipped++;
    }
  }

  if (allowedUserIds.length === 0) {
    return Response.json({ sent: 0, pruned: 0, skipped }, { status: 200 });
  }

  // 3. Load VAPID keys and push subscriptions for the allowed users.
  const [vapidPublicKey, vapidPrivateKey, subsResult] = await Promise.all([
    getVaultSecret("devsched_vapid_public_key"),
    getVaultSecret("devsched_vapid_private_key"),
    admin
      .from("push_subscriptions")
      .select("id, user_id, endpoint, p256dh, auth")
      .in("user_id", allowedUserIds)
      .returns<PushSubscriptionRow[]>(),
  ]);

  if (!vapidPublicKey || !vapidPrivateKey) {
    console.error("Missing VAPID keys in Vault");
    return Response.json({ sent: 0, pruned: 0, skipped }, { status: 200 });
  }

  const { data: subscriptions, error: subsError } = subsResult;
  if (subsError) {
    console.error("Failed to load push_subscriptions:", subsError);
  }

  if (!subscriptions || subscriptions.length === 0) {
    return Response.json({ sent: 0, pruned: 0, skipped }, { status: 200 });
  }

  const payload = JSON.stringify({
    title: record.title,
    body: record.message,
    url: record.link || "/",
  });

  let sent = 0;
  let pruned = 0;
  for (const sub of subscriptions) {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        payload,
        {
          vapidDetails: {
            subject: "mailto:devsched@bisu.edu.ph",
            publicKey: vapidPublicKey,
            privateKey: vapidPrivateKey,
          },
        },
      );
      sent++;
    } catch (err) {
      const statusCode = getStatusCode(err);
      if (statusCode === 404 || statusCode === 410) {
        const { error: deleteError } = await admin
          .from("push_subscriptions")
          .delete()
          .eq("id", sub.id);
        if (deleteError) {
          console.error("Failed to prune stale subscription:", deleteError);
        } else {
          pruned++;
        }
      } else {
        console.error("Failed to send push notification:", err);
      }
    }
  }

  return Response.json({ sent, pruned, skipped }, { status: 200 });
});
