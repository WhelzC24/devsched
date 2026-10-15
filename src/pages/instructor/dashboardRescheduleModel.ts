export function canSaveDeadlineReschedules(isOnline: boolean, saving: boolean, ownTaskCount: number) {
  return isOnline && !saving && ownTaskCount > 0
}
