const emojis = [
  { emoji: "🎲", name: "dice", keywords: "game chance roll" },
  { emoji: "🪙", name: "coin", keywords: "chance money toss" },
  { emoji: "🎯", name: "target", keywords: "aim game" },
  { emoji: "🃏", name: "joker", keywords: "card game" },
  { emoji: "🏆", name: "trophy", keywords: "prize win" },
  { emoji: "🥇", name: "gold medal", keywords: "" },
  { emoji: "🥈", name: "silver medal", keywords: "" },
  { emoji: "🥉", name: "bronze medal", keywords: "" },
  { emoji: "⚽", name: "football", keywords: "sport soccer" },
  { emoji: "🏀", name: "basketball", keywords: "" },
  { emoji: "🏈", name: "american football", keywords: "" },
  { emoji: "⚾", name: "baseball", keywords: "" },
  { emoji: "🎾", name: "tennis", keywords: "" },
  { emoji: "🏐", name: "volleyball", keywords: "" },
  { emoji: "🏓", name: "ping pong", keywords: "" },
  { emoji: "🏸", name: "badminton", keywords: "" },
  { emoji: "🥏", name: "frisbee", keywords: "" },
  { emoji: "🎳", name: "bowling", keywords: "" },
  { emoji: "🎮", name: "video game", keywords: "" },
  { emoji: "🧩", name: "puzzle", keywords: "" },
  { emoji: "♟️", name: "chess", keywords: "" },
  { emoji: "🎨", name: "art", keywords: "" },
  { emoji: "🎼", name: "music", keywords: "" },
  { emoji: "🎤", name: "microphone", keywords: "" },
  { emoji: "🐶", name: "dog", keywords: "" },
  { emoji: "🐱", name: "cat", keywords: "" },
  { emoji: "🐭", name: "mouse", keywords: "" },
  { emoji: "🐹", name: "hamster", keywords: "" },
  { emoji: "🐰", name: "rabbit", keywords: "" },
  { emoji: "🦊", name: "fox", keywords: "" },
  { emoji: "🐻", name: "bear", keywords: "" },
  { emoji: "🐼", name: "panda", keywords: "" },
  { emoji: "🐨", name: "koala", keywords: "" },
  { emoji: "🐯", name: "tiger", keywords: "" },
  { emoji: "🦁", name: "lion", keywords: "" },
  { emoji: "🐮", name: "cow", keywords: "" },
  { emoji: "🐷", name: "pig", keywords: "" },
  { emoji: "🐸", name: "frog", keywords: "" },
  { emoji: "🐵", name: "monkey", keywords: "" },
  { emoji: "🐔", name: "chicken", keywords: "" },
  { emoji: "🐧", name: "penguin", keywords: "" },
  { emoji: "🐦", name: "bird", keywords: "" },
  { emoji: "🦋", name: "butterfly", keywords: "" },
  { emoji: "🐝", name: "bee", keywords: "" },
  { emoji: "🐞", name: "ladybug", keywords: "" },
  { emoji: "🐢", name: "turtle", keywords: "" },
  { emoji: "🐬", name: "dolphin", keywords: "" },
  { emoji: "🐳", name: "whale", keywords: "" },
  { emoji: "🦖", name: "dinosaur", keywords: "" },
  { emoji: "🌱", name: "seedling", keywords: "" },
  { emoji: "🌲", name: "evergreen", keywords: "" },
  { emoji: "🌳", name: "tree", keywords: "" },
  { emoji: "🌵", name: "cactus", keywords: "" },
  { emoji: "🌷", name: "tulip", keywords: "" },
  { emoji: "🌸", name: "flower", keywords: "" },
  { emoji: "🌻", name: "sunflower", keywords: "" },
  { emoji: "🍀", name: "clover", keywords: "" },
  { emoji: "🍎", name: "apple", keywords: "" },
  { emoji: "🍐", name: "pear", keywords: "" },
  { emoji: "🍊", name: "orange fruit", keywords: "" },
  { emoji: "🍋", name: "lemon", keywords: "" },
  { emoji: "🍌", name: "banana", keywords: "" },
  { emoji: "🍉", name: "watermelon", keywords: "" },
  { emoji: "🍇", name: "grapes", keywords: "" },
  { emoji: "🍓", name: "strawberry", keywords: "" },
  { emoji: "🫐", name: "blueberry", keywords: "" },
  { emoji: "🍒", name: "cherries", keywords: "" },
  { emoji: "🍑", name: "peach", keywords: "" },
  { emoji: "🥝", name: "kiwi", keywords: "" },
  { emoji: "🍍", name: "pineapple", keywords: "" },
  { emoji: "🥭", name: "mango", keywords: "" },
  { emoji: "🥕", name: "carrot", keywords: "" },
  { emoji: "🌽", name: "corn", keywords: "" },
  { emoji: "🥦", name: "broccoli", keywords: "" },
  { emoji: "🍅", name: "tomato", keywords: "" },
  { emoji: "🥑", name: "avocado", keywords: "" },
  { emoji: "🍕", name: "pizza", keywords: "" },
  { emoji: "🍔", name: "burger", keywords: "" },
  { emoji: "🍿", name: "popcorn", keywords: "" },
  { emoji: "🍪", name: "cookie", keywords: "" },
  { emoji: "🍰", name: "cake", keywords: "" },
  { emoji: "🍩", name: "donut", keywords: "" },
  { emoji: "🍦", name: "ice cream", keywords: "" },
  { emoji: "🚀", name: "rocket", keywords: "" },
  { emoji: "🛸", name: "ufo", keywords: "" },
  { emoji: "🪐", name: "saturn planet", keywords: "" },
  { emoji: "🌍", name: "earth globe", keywords: "" },
  { emoji: "🌎", name: "earth americas", keywords: "" },
  { emoji: "🌙", name: "moon", keywords: "" },
  { emoji: "⭐", name: "star", keywords: "" },
  { emoji: "🌟", name: "glowing star", keywords: "" },
  { emoji: "☀️", name: "sun", keywords: "" },
  { emoji: "🌤️", name: "cloud sun", keywords: "" },
  { emoji: "⛈️", name: "storm", keywords: "" },
  { emoji: "⚡", name: "lightning", keywords: "" },
  { emoji: "🔥", name: "fire", keywords: "" },
  { emoji: "💧", name: "water drop", keywords: "" },
  { emoji: "🌈", name: "rainbow", keywords: "" },
  { emoji: "❄️", name: "snowflake", keywords: "" },
  { emoji: "☔", name: "rain", keywords: "" },
  { emoji: "🌪️", name: "tornado", keywords: "" },
  { emoji: "🌊", name: "ocean wave", keywords: "" },
  { emoji: "🔬", name: "microscope", keywords: "" },
  { emoji: "🧪", name: "test tube", keywords: "" },
  { emoji: "🧬", name: "dna", keywords: "" },
  { emoji: "💡", name: "idea light", keywords: "" },
  { emoji: "⚙️", name: "gear settings", keywords: "" },
  { emoji: "🔭", name: "telescope", keywords: "" },
  { emoji: "🛰️", name: "satellite", keywords: "" },
  { emoji: "🧲", name: "magnet", keywords: "" },
  { emoji: "⚗️", name: "chemistry", keywords: "" },
  { emoji: "🧫", name: "petri dish", keywords: "" },
  { emoji: "🧠", name: "brain", keywords: "" },
  { emoji: "📡", name: "antenna", keywords: "" },
  { emoji: "💻", name: "computer", keywords: "" },
  { emoji: "⌨️", name: "keyboard", keywords: "" },
  { emoji: "📱", name: "phone", keywords: "" },
  { emoji: "🔋", name: "battery", keywords: "" },
  { emoji: "🔌", name: "plug", keywords: "" },
  { emoji: "🧮", name: "abacus", keywords: "" },
  { emoji: "📐", name: "triangle ruler", keywords: "" },
  { emoji: "📏", name: "ruler", keywords: "" },
  { emoji: "😀", name: "happy smile", keywords: "" },
  { emoji: "😃", name: "grin smile", keywords: "" },
  { emoji: "😄", name: "smiling happy", keywords: "" },
  { emoji: "😁", name: "grinning", keywords: "" },
  { emoji: "😆", name: "laugh happy", keywords: "" },
  { emoji: "😎", name: "cool sunglasses", keywords: "" },
  { emoji: "🤔", name: "thinking", keywords: "" },
  { emoji: "🥳", name: "celebrate party", keywords: "" },
  { emoji: "🤯", name: "mind blown", keywords: "" },
  { emoji: "😊", name: "smile friendly", keywords: "" },
  { emoji: "🙂", name: "slight smile", keywords: "" },
  { emoji: "😉", name: "wink", keywords: "" },
  { emoji: "🤓", name: "nerd glasses", keywords: "" },
  { emoji: "😴", name: "sleep", keywords: "" },
  { emoji: "👍", name: "thumbs up", keywords: "" },
  { emoji: "👏", name: "clap", keywords: "" },
  { emoji: "🙌", name: "raise hands", keywords: "" },
  { emoji: "👋", name: "wave", keywords: "" },
  { emoji: "✋", name: "hand stop", keywords: "" },
  { emoji: "🤝", name: "handshake", keywords: "" },
  { emoji: "💪", name: "strength", keywords: "" },
  { emoji: "❤️", name: "red heart", keywords: "" },
  { emoji: "🧡", name: "orange heart", keywords: "" },
  { emoji: "💛", name: "yellow heart", keywords: "" },
  { emoji: "💚", name: "green heart", keywords: "" },
  { emoji: "💙", name: "blue heart", keywords: "" },
  { emoji: "💜", name: "purple heart", keywords: "" },
  { emoji: "🤍", name: "white heart", keywords: "" },
  { emoji: "🖤", name: "black heart", keywords: "" },
  { emoji: "🔴", name: "red circle", keywords: "" },
  { emoji: "🟠", name: "orange circle", keywords: "" },
  { emoji: "🟡", name: "yellow circle", keywords: "" },
  { emoji: "🟢", name: "green circle", keywords: "" },
  { emoji: "🔵", name: "blue circle", keywords: "" },
  { emoji: "🟣", name: "purple circle", keywords: "" },
  { emoji: "⚫", name: "black circle", keywords: "" },
  { emoji: "⚪", name: "white circle", keywords: "" },
  { emoji: "🟤", name: "brown circle", keywords: "" },
  { emoji: "✅", name: "check mark", keywords: "" },
  { emoji: "❌", name: "cross mark", keywords: "" },
  { emoji: "❓", name: "question mark", keywords: "" },
  { emoji: "❗", name: "exclamation", keywords: "" },
  { emoji: "💯", name: "hundred points", keywords: "" },
  { emoji: "🔷", name: "blue diamond", keywords: "" },
  { emoji: "🔶", name: "orange diamond", keywords: "" },
  { emoji: "🔺", name: "red triangle", keywords: "" },
  { emoji: "🔻", name: "down triangle", keywords: "" },
  { emoji: "⬛", name: "black square", keywords: "" },
  { emoji: "⬜", name: "white square", keywords: "" },
  { emoji: "➕", name: "plus", keywords: "" },
  { emoji: "➖", name: "minus", keywords: "" },
  { emoji: "✖️", name: "multiply", keywords: "" },
  { emoji: "➗", name: "divide", keywords: "" },
  { emoji: "🦄", name: "unicorn", keywords: "unicorn fantasy" },
  { emoji: "🦕", name: "sauropod", keywords: "dinosaur" },
  { emoji: "🪳", name: "cockroach", keywords: "insect bug" },
  { emoji: "🌿", name: "herb", keywords: "leaf plant" },
  { emoji: "🥜", name: "peanuts", keywords: "nut food" },
  { emoji: "📖", name: "open book", keywords: "book reading" },
  { emoji: "🧭", name: "compass", keywords: "direction navigation" },
  { emoji: "🥴", name: "woozy face", keywords: "dizzy silly" },
  { emoji: "🩷", name: "pink heart", keywords: "love heart" },
  { emoji: "🟧", name: "orange square", keywords: "orange shape" },
  { emoji: "🟦", name: "blue square", keywords: "blue shape" }
];

let popover, activeTrigger, targetInput;
function close(returnFocus = false) {
  if (!popover || popover.hidden) return;
  popover.hidden = true;
  if (activeTrigger) activeTrigger.setAttribute('aria-expanded', 'false');
  const previous = activeTrigger;
  activeTrigger = targetInput = null;
  if (returnFocus && previous?.isConnected) previous.focus();
}
function render(query = '') {
  const grid = popover.querySelector('.emoji-grid');
  const term = query.trim().toLocaleLowerCase();
  const matches = emojis.filter(item => `${item.name} ${item.keywords}`.toLocaleLowerCase().includes(term));
  grid.replaceChildren(...matches.map(item => {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'emoji-choice'; button.textContent = item.emoji;
    button.title = item.name; button.setAttribute('aria-label', item.name);
    button.addEventListener('click', () => insert(item.emoji));
    return button;
  }));
  popover.querySelector('.emoji-empty').hidden = matches.length > 0;
}
function insert(emoji) {
  if (!targetInput?.isConnected) return close();
  const input = targetInput;
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? start;
  if (input.maxLength > 0 && input.value.length - (end - start) + emoji.length > input.maxLength) return;
  if (typeof input.setRangeText === 'function') input.setRangeText(emoji, start, end, 'end');
  else input.value = input.value.slice(0, start) + emoji + input.value.slice(end);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.focus(); close();
}
function ensurePopover() {
  if (popover) return;
  popover = document.createElement('section');
  popover.id = 'emojiPickerPopover'; popover.className = 'emoji-picker-popover';
  popover.setAttribute('role', 'dialog'); popover.setAttribute('aria-label', 'Emoji picker'); popover.hidden = true;
  popover.innerHTML = '<input class="emoji-search" type="search" placeholder="Search emojis…" aria-label="Search emojis"><div class="emoji-grid" role="group" aria-label="Emojis"></div><p class="emoji-empty" hidden>No matching emojis</p>';
  document.body.append(popover);
  popover.querySelector('.emoji-search').addEventListener('input', e => render(e.target.value));
  document.addEventListener('keydown', e => {
    if (popover.hidden || e.key !== 'Escape') return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); close(true);
  }, true);
  document.addEventListener('pointerdown', e => {
    if (!popover.hidden && !popover.contains(e.target) && !e.target.closest?.('.emoji-trigger')) e.stopPropagation();
  }, true);
  document.addEventListener('click', e => {
    if (popover.hidden || popover.contains(e.target) || e.target.closest?.('.emoji-trigger')) return;
    e.stopPropagation(); close();
  }, true);
  document.addEventListener('emoji-picker:close-within', e => {
    if (activeTrigger && e.detail?.root?.contains(targetInput)) close();
  });
}
function open(trigger) {
  const wrapper = trigger.closest('.emoji-input-wrap');
  const input = wrapper?.querySelector('input');
  if (!input) return;
  if (activeTrigger === trigger && !popover.hidden) return close();
  if (activeTrigger) activeTrigger.setAttribute('aria-expanded', 'false');
  targetInput = input; activeTrigger = trigger; trigger.setAttribute('aria-expanded', 'true');
  const search = popover.querySelector('.emoji-search'); search.value = ''; render();
  popover.hidden = false;
  const rect = trigger.getBoundingClientRect(), margin = 10;
  const width = Math.min(300, window.innerWidth - margin * 2);
  const height = Math.min(popover.offsetHeight, window.innerHeight - margin * 2);
  const left = Math.max(margin, Math.min(rect.left, window.innerWidth - width - margin));
  const top = rect.bottom + 6 + height <= window.innerHeight - margin ? rect.bottom + 6 : Math.max(margin, rect.top - height - 6);
  popover.style.left = `${left}px`; popover.style.top = `${top}px`; search.focus();
}
export function initEmojiPicker() {
  ensurePopover();
  document.addEventListener('click', e => {
    const trigger = e.target.closest?.('.emoji-trigger');
    if (trigger) { e.preventDefault(); open(trigger); }
  });
  const panel = document.querySelector('#mcCustomIntegrandPanel');
  if (panel && !panel.dataset.emojiObserver) {
    panel.dataset.emojiObserver = 'true';
    new MutationObserver(() => { if ((panel.hidden || getComputedStyle(panel).display === 'none') && targetInput && panel.contains(targetInput)) close(); }).observe(panel, { attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
  }
}
