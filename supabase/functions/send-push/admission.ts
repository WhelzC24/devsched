type AdmissionRpc = (name: string, args: { p_ids: string[]; p_status_notice: boolean }) => PromiseLike<{ data: unknown; error: unknown }>

export async function filterPushRecipients(
  rpc: AdmissionRpc,
  ids: string[],
  notice: { user_id?: string | null; type: string; link?: string | null },
): Promise<string[]> {
  if (ids.length === 0) return []
  const { data, error } = await rpc('filter_active_notification_recipients', {
    p_ids: ids,
    p_status_notice: Boolean(notice.user_id && notice.type === 'info' && notice.link === '/account-status'),
  })
  if (error || !Array.isArray(data) || !data.every(id => typeof id === 'string' && ids.includes(id))) {
    throw new Error('Recipient admission is unavailable')
  }
  return data
}
