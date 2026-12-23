// Lanka mode: which funny clip may play at which moment. Files live in public/lanka/<name>.mp3.
export const CLIPS = {
  start:['raththaran', 'patiyo'],
  wave:['beesam', 'light', 'patiyo'],
  kill:['chicken', 'bruh', 'boom'],
  head:['faaah', 'boom'],
  streak:['karadarayak', 'yay'],
  dead:['hami', 'mawa', 'karadarayak'],
  win:['yay', 'raththaran'],
  lose:['violin', 'laugh', 'light'],
  friendly:['kata', 'karadara'],
  empty:['cricket', 'boru'],
};
/** [importance, quiet seconds before it]. Important moments cut in, small ones wait their turn. */
export const RULES = { start:[2, 0], wave:[2, 0], kill:[0, 6], head:[1, 3], streak:[2, 2], dead:[3, 0], win:[4, 0], lose:[4, 0], friendly:[1, 4], empty:[0, 12] };
