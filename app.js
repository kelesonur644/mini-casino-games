const STARTING_BALANCE = 1000;
const SUITS = ["♠", "♥", "♦", "♣"];
const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
const SYMBOLS = ["🍒", "🍋", "🍇", "🔔", "⭐", "7️⃣"];
const RED_NUMBERS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const games = {
  slots: { eyebrow: "ŞANS MAKİNESİ", title: "Slot" },
  blackjack: { eyebrow: "KART MASASI", title: "Blackjack" },
  roulette: { eyebrow: "ÇARK MASASI", title: "Rulet" },
  poker: { eyebrow: "KART MASASI", title: "Beş Kart Poker" },
};

const storedBalance = localStorage.getItem("sans-klubu-balance");
let balance = storedBalance === null ? STARTING_BALANCE : Number(storedBalance);
if (!Number.isFinite(balance) || balance < 0) balance = STARTING_BALANCE;
let currentGame = "slots";
let bet = 25;
let slotResult = ["🍒", "🍋", "⭐"];
let blackjack = { phase: "idle", player: [], dealer: [], stake: 0, deck: [] };
let roulette = { selection: "Kırmızı", result: null };
let poker = { phase: "idle", player: [], dealer: [], stake: 0, discards: [], deck: [] };
let message = "Bahsini seç ve makaraları çevir.";
let messageKind = "";

const $ = (selector) => document.querySelector(selector);
const balanceEl = $("#balance");
const area = $("#game-area");
const messageEl = $("#message");

function formatNumber(number) {
  return Math.floor(number).toLocaleString("tr-TR");
}

function saveBalance() {
  localStorage.setItem("sans-klubu-balance", String(balance));
  balanceEl.textContent = formatNumber(balance);
}

function say(text, kind = "") {
  message = text;
  messageKind = kind;
  messageEl.textContent = message;
  messageEl.className = `message ${messageKind}`;
}

function shuffledDeck() {
  const deck = SUITS.flatMap((suit) => RANKS.map((rank) => ({ suit, rank })));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function cardValue(card) {
  if (card.rank === "A") return 11;
  if (["K", "Q", "J"].includes(card.rank)) return 10;
  return Number(card.rank);
}

function handTotal(hand) {
  let total = hand.reduce((sum, card) => sum + cardValue(card), 0);
  let aces = hand.filter((card) => card.rank === "A").length;
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return total;
}

function cardMarkup(card, options = {}) {
  if (!card) return `<span class="playing-card back" aria-label="Gizli kart">✦</span>`;
  const classes = ["playing-card", ["♥", "♦"].includes(card.suit) ? "red" : ""];
  if (options.selectable) classes.push("selectable");
  if (options.discard) classes.push("discard");
  const aria = `${card.rank} ${card.suit}${options.selectable ? ", atmak için seç" : ""}`;
  return `<span class="${classes.join(" ")}" ${options.selectable ? `data-discard="${options.index}"` : ""} aria-label="${aria}">${card.rank}${card.suit}</span>`;
}

function cardsMarkup(hand, options = {}) {
  return hand.length
    ? hand.map((card, index) => cardMarkup(card, {
        selectable: options.selectable,
        discard: options.discards?.includes(index),
        index,
      })).join("")
    : `<span class="empty-hand">Kartlar dağıtılmadı</span>`;
}

function handBox(title, hand, score, options = {}) {
  const hidden = options.hideLast && hand.length > 1;
  const shown = hidden ? hand.slice(0, -1).map((card) => cardMarkup(card)).join("") + cardMarkup(null) : cardsMarkup(hand, options);
  return `<div class="hand-box"><div class="hand-title"><span>${title}</span><strong>${score}</strong></div><div class="cards">${shown}</div></div>`;
}

function controls() {
  return `<div class="control-row"><span class="control-label">BAHİS</span>${[10, 25, 50, 100].map((amount) =>
    `<button class="chip ${bet === amount ? "selected" : ""}" data-bet="${amount}" ${amount > balance ? "disabled" : ""}>${amount}</button>`
  ).join("")}<span class="control-label">JETON</span></div>`;
}

function action(label, dataAction, disabled = false, secondary = false) {
  return `<button class="action ${secondary ? "secondary" : ""}" data-action="${dataAction}" ${disabled ? "disabled" : ""}>${label}</button>`;
}

function renderSlots() {
  area.innerHTML = `
    <div class="reels" aria-label="Slot makaraları">${slotResult.map((symbol) => `<div class="reel">${symbol}</div>`).join("")}</div>
    ${controls()}
    <div class="control-row">${action("ÇEVİR", "spin", bet > balance)}</div>
    <p class="helper">Üç aynı sembol: bahis × 5 · İki aynı: bahis × 1,5</p>`;
}

function renderBlackjack() {
  const active = blackjack.phase === "playing";
  const complete = blackjack.phase === "done";
  const dealerTotal = active ? blackjack.dealer.length ? `${cardValue(blackjack.dealer[0])} + ?` : "—" : handTotal(blackjack.dealer);
  area.innerHTML = `
    <div class="hands">
      ${handBox("SEN", blackjack.player, blackjack.player.length ? handTotal(blackjack.player) : "—")}
      ${handBox("KRUPİYE", blackjack.dealer, dealerTotal, { hideLast: active })}
    </div>
    ${active ? `<div class="control-row">${action("KART ÇEK", "hit")}${action("DUR", "stand", false, true)}</div>` : ""}
    ${!active ? `${controls()}<div class="control-row">${action(complete ? "YENİ EL" : "DAĞIT", "deal", bet > balance)}</div>` : ""}
    <p class="helper">21’i geçmeden krupiyeden yüksek ol. Blackjack ödemesi 3:2.</p>`;
}

function renderRoulette() {
  const result = roulette.result;
  area.innerHTML = `
    <div class="roulette-result">
      <div class="roulette-number ${result ? result.color : "green"}">${result ? result.number : "?"}</div>
      <span class="roulette-caption">${result ? `${result.colorName} · ${result.number === 0 ? "Sıfır" : result.number}` : "Çarkı döndür"}</span>
    </div>
    <div class="choices">${[
      ["Kırmızı", "red"], ["Siyah", "black"], ["Tek", ""], ["Çift", ""], ["0", "green"],
    ].map(([choice, color]) => `<button class="choice ${color} ${roulette.selection === choice ? "selected" : ""}" data-choice="${choice}">${choice}</button>`).join("")}</div>
    ${controls()}
    <div class="control-row">${action("DÖNDÜR", "roulette", bet > balance)}</div>
    <p class="helper">Doğru renge veya tek/çifte bahis 2×, sıfıra bahis 36× öder.</p>`;
}

function renderPoker() {
  const active = poker.phase === "draw";
  const complete = poker.phase === "done";
  const playerScore = active || complete ? pokerHand(poker.player)[0] : "—";
  const dealerScore = complete ? pokerHand(poker.dealer)[0] : active ? "?" : "—";
  area.innerHTML = `
    <div class="hands">
      ${handBox("SEN", poker.player, playerScore, { selectable: active, discards: poker.discards })}
      ${handBox("KRUPİYE", poker.dealer, dealerScore, { hideLast: active })}
    </div>
    ${active ? `<p class="helper">Atmak istediğin en fazla 3 karta dokun; sonra değiştir.</p><div class="control-row">${action("KARTLARI DEĞİŞTİR", "draw")}</div>` : ""}
    ${!active ? `${controls()}<div class="control-row">${action(complete ? "YENİ EL" : "DAĞIT", "poker-deal", bet > balance)}</div>` : ""}
    <p class="helper">Çift veya daha iyisi kazanır. Kazanç bahis kadar, çift üstü ise 2× öder.</p>`;
}

function render() {
  const info = games[currentGame];
  $("#table-eyebrow").textContent = info.eyebrow;
  $("#table-title").textContent = info.title;
  document.querySelectorAll(".nav-button").forEach((button) => {
    const selected = button.dataset.game === currentGame;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-selected", String(selected));
  });
  if (currentGame === "slots") renderSlots();
  if (currentGame === "blackjack") renderBlackjack();
  if (currentGame === "roulette") renderRoulette();
  if (currentGame === "poker") renderPoker();
  messageEl.textContent = message;
  messageEl.className = `message ${messageKind}`;
}

function startBet(amount) {
  if (amount > balance) {
    say("Bu bahis için yeterli sanal jetonun yok.", "loss");
    return false;
  }
  balance -= amount;
  saveBalance();
  return true;
}

function finishBet(payout, text) {
  balance += payout;
  saveBalance();
  say(text, payout > 0 ? "win" : "loss");
}

function spinSlots() {
  if (!startBet(bet)) return;
  slotResult = Array.from({ length: 3 }, () => SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]);
  const counts = slotResult.reduce((result, symbol) => {
    result[symbol] = (result[symbol] || 0) + 1;
    return result;
  }, {});
  const match = Math.max(...Object.values(counts));
  const payout = match === 3 ? bet * 5 : match === 2 ? Math.floor(bet * 1.5) : 0;
  finishBet(payout, payout ? `${match === 3 ? "Üçlü eşleşme!" : "İkili eşleşme!"} ${formatNumber(payout)} jeton kazandın.` : "Bu sefer olmadı. Bir sonraki turda şansını dene.");
  render();
}

function dealBlackjack() {
  if (!startBet(bet)) return;
  const deck = shuffledDeck();
  blackjack = { phase: "playing", player: [deck.pop(), deck.pop()], dealer: [deck.pop(), deck.pop()], stake: bet, deck };
  if (handTotal(blackjack.player) === 21) {
    blackjack.phase = "done";
    const payout = handTotal(blackjack.dealer) === 21 ? blackjack.stake : blackjack.stake + Math.floor(blackjack.stake * 1.5);
    finishBet(payout, handTotal(blackjack.dealer) === 21 ? "İkinizde de blackjack — beraberlik." : `Blackjack! ${formatNumber(payout - blackjack.stake)} jeton kazandın.`);
  } else {
    say("Elin açık. Kart çek veya dur.", "");
  }
  render();
}

function hitBlackjack() {
  blackjack.player.push(blackjack.deck.pop());
  const total = handTotal(blackjack.player);
  if (total > 21) {
    blackjack.phase = "done";
    finishBet(0, `Elin ${total} oldu; 21’i geçtin.`);
  } else if (total === 21) {
    standBlackjack();
    return;
  } else {
    say(`El toplamın ${total}. Kart çekebilir veya durabilirsin.`);
  }
  render();
}

function standBlackjack() {
  while (handTotal(blackjack.dealer) < 17) blackjack.dealer.push(blackjack.deck.pop());
  blackjack.phase = "done";
  const player = handTotal(blackjack.player);
  const dealer = handTotal(blackjack.dealer);
  if (dealer > 21 || player > dealer) finishBet(blackjack.stake * 2, `Kazandın! ${formatNumber(blackjack.stake)} jeton kâr.`);
  else if (player === dealer) finishBet(blackjack.stake, "Berabere — bahsin iade edildi.");
  else finishBet(0, `Krupiyenin ${dealer} eli kazandı.`);
  render();
}

function spinRoulette() {
  if (!startBet(bet)) return;
  const number = Math.floor(Math.random() * 37);
  const color = number === 0 ? "green" : RED_NUMBERS.has(number) ? "red" : "black";
  const colorName = { red: "Kırmızı", black: "Siyah", green: "Yeşil" }[color];
  roulette.result = { number, color, colorName };
  const choice = roulette.selection;
  const won = choice === "0" ? number === 0
    : choice === "Kırmızı" || choice === "Siyah" ? colorName === choice
    : choice === "Tek" ? number > 0 && number % 2 === 1
    : number > 0 && number % 2 === 0;
  const payout = won ? choice === "0" ? bet * 36 : bet * 2 : 0;
  finishBet(payout, won ? `Kazandın! Top ${number} — ${formatNumber(payout - bet)} jeton kâr.` : `Top ${number} ${colorName.toLocaleLowerCase("tr-TR")} geldi. Bu tur olmadı.`);
  render();
}

function pokerHand(hand) {
  const values = hand.map((card) => card.rank === "A" ? 14 : RANKS.indexOf(card.rank) + 2).sort((a, b) => b - a);
  const counts = new Map();
  values.forEach((value) => counts.set(value, (counts.get(value) || 0) + 1));
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const flush = hand.every((card) => card.suit === hand[0].suit);
  const distinct = [...new Set(values)].sort((a, b) => b - a);
  const straightHigh = distinct.length === 5 && distinct[0] - distinct[4] === 4 ? distinct[0]
    : distinct.join(",") === "14,5,4,3,2" ? 5 : 0;
  if (flush && straightHigh) return ["Sıralı renk", [straightHigh]];
  if (groups[0][1] === 4) return ["Dörtlü", [groups[0][0], groups[1][0]]];
  if (groups[0][1] === 3 && groups[1][1] === 2) return ["Full house", [groups[0][0], groups[1][0]]];
  if (flush) return ["Renk", values];
  if (straightHigh) return ["Kent", [straightHigh]];
  if (groups[0][1] === 3) return ["Üçlü", [groups[0][0], ...groups.slice(1).map(([v]) => v)]];
  if (groups[0][1] === 2 && groups[1][1] === 2) return ["İki çift", [groups[0][0], groups[1][0], groups[2][0]]];
  if (groups[0][1] === 2) return ["Çift", [groups[0][0], ...groups.slice(1).map(([v]) => v)]];
  return ["Yüksek kart", values];
}

function comparePokerHands(first, second) {
  const firstRank = pokerHand(first);
  const secondRank = pokerHand(second);
  const strength = ["Yüksek kart", "Çift", "İki çift", "Üçlü", "Kent", "Renk", "Full house", "Dörtlü", "Sıralı renk"];
  const categoryDiff = strength.indexOf(firstRank[0]) - strength.indexOf(secondRank[0]);
  if (categoryDiff) return categoryDiff;
  for (let i = 0; i < firstRank[1].length; i++) {
    if (firstRank[1][i] !== secondRank[1][i]) return firstRank[1][i] - secondRank[1][i];
  }
  return 0;
}

function dealPoker() {
  if (!startBet(bet)) return;
  const deck = shuffledDeck();
  poker = { phase: "draw", player: deck.splice(0, 5), dealer: deck.splice(0, 5), stake: bet, discards: [], deck };
  say("Seçtiğin kartlar değiştirilecek. En fazla 3 kart seç.", "");
  render();
}

function drawPoker() {
  const replacements = poker.deck.splice(0, poker.discards.length);
  poker.discards.forEach((index, i) => { poker.player[index] = replacements[i]; });
  poker.discards = [];
  poker.phase = "done";
  const result = comparePokerHands(poker.player, poker.dealer);
  const playerHand = pokerHand(poker.player)[0];
  const dealerHand = pokerHand(poker.dealer)[0];
  const payout = result > 0 ? poker.stake * (playerHand === "Çift" ? 2 : 3)
    : result === 0 ? poker.stake : 0;
  const text = result > 0 ? `${playerHand} ile kazandın! ${formatNumber(payout - poker.stake)} jeton kâr.`
    : result === 0 ? `${playerHand} ile beraberlik — bahsin iade edildi.`
    : `${dealerHand} senin ${playerHand} elini geçti.`;
  finishBet(payout, text);
  render();
}

document.addEventListener("click", (event) => {
  const target = event.target.closest("button, [data-discard]");
  if (!target) return;
  if (target.matches(".nav-button")) {
    currentGame = target.dataset.game;
    say(currentGame === "slots" ? "Bahsini seç ve makaraları çevir." : "Bahsini seç ve oyuna başla.");
    render();
  } else if (target.dataset.bet) {
    bet = Number(target.dataset.bet);
    render();
  } else if (target.dataset.choice) {
    roulette.selection = target.dataset.choice;
    render();
  } else if (target.dataset.discard !== undefined && poker.phase === "draw") {
    const index = Number(target.dataset.discard);
    poker.discards = poker.discards.includes(index)
      ? poker.discards.filter((item) => item !== index)
      : poker.discards.length < 3 ? [...poker.discards, index] : poker.discards;
    render();
  } else if (target.dataset.action === "spin") spinSlots();
  else if (target.dataset.action === "deal") dealBlackjack();
  else if (target.dataset.action === "hit") hitBlackjack();
  else if (target.dataset.action === "stand") standBlackjack();
  else if (target.dataset.action === "roulette") spinRoulette();
  else if (target.dataset.action === "poker-deal") dealPoker();
  else if (target.dataset.action === "draw") drawPoker();
});

saveBalance();
render();
