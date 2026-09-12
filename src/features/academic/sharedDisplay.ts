export function initialsFromName(name: string, fallback: string) {
  return name.split(' ').filter(Boolean).map(part => part[0]).join('').toUpperCase().slice(0, 2) || fallback
}
