export type EligibleStudent = { id: string; name: string }
export type GroupingSettings = { mode: 'count' | 'size'; value: number; seed?: string }
export type GroupDraft = { key: string; studentIds: string[]; leaderId: string }

function rank(value: string) {
  let hash = 2166136261
  for (const character of value) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619)
  return hash >>> 0
}

export function previewGroups(students: EligibleStudent[], settings: GroupingSettings): GroupDraft[] {
  if (students.length === 0) return []
  if (students.length > 1000 || new Set(students.map(student => student.id)).size !== students.length) {
    throw new Error('Select up to 1,000 distinct eligible students.')
  }
  if (!Number.isInteger(settings.value) || settings.value < 1 || settings.value > 1000) {
    throw new Error('Enter a whole number from 1 to 1,000.')
  }
  const count = settings.mode === 'count' ? settings.value : Math.ceil(students.length / settings.value)
  if (count > students.length || count > 100) throw new Error('Choose up to 100 nonempty groups, with at least one student each.')
  const ordered = [...students].sort((a, b) => rank(`${settings.seed ?? 'devsched'}:${a.id}`) - rank(`${settings.seed ?? 'devsched'}:${b.id}`) || a.id.localeCompare(b.id))
  const groups: GroupDraft[] = Array.from({ length: count }, (_, i) => ({ key: `group-${i + 1}`, studentIds: [], leaderId: '' }))
  ordered.forEach((student, index) => groups[index % count].studentIds.push(student.id))
  return groups.map(group => ({ ...group, leaderId: group.studentIds[0] }))
}

export function validateGroupDrafts(groups: GroupDraft[], students: EligibleStudent[]): string | null {
  if (groups.length === 0 || groups.length > 100) return 'Create between 1 and 100 groups.'
  const eligible = new Set(students.map(student => student.id))
  const assigned = new Set<string>()
  for (const group of groups) {
    if (group.studentIds.length === 0) return 'Every group needs at least one student.'
    if (group.studentIds.some(id => !eligible.has(id))) return 'Only eligible students can be grouped.'
    if (!group.studentIds.includes(group.leaderId)) return 'Select a student member as each group leader.'
    for (const id of group.studentIds) {
      if (assigned.has(id)) return 'Assign each selected student only once.'
      assigned.add(id)
    }
  }
  return null
}
