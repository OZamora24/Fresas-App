import { useEffect, useMemo, useRef, useState } from 'react';
import Head from 'next/head';
import Seo from '../components/Seo';
import Link from 'next/link';
import Script from 'next/script';
import { BASES, PRICES, TOPPINGS, SYRUPS, toppingsCost, freeCupDeal, FREE_CUP_EVERY, todayDateKey, maxPreorderDateKey, formatDateKey, getAvailablePickupTimes, buildPickupTimes, formatWeekdaysList, MAX_EXTRA_TOPPING_QTY, PANCAKE_BASE_NAME, PANCAKE_SIZES, PANCAKE_TOPPINGS, KITTY_BASE_NAME, KITTY_SIZES, KITTY_COUNT, isKittyItem, isKittySize, isPancakeItem, pancakeSizeFor, pancakePieces, pancakeItemCost, pancakeExtraCount, PANCAKE_EXTRA_TOPPING_PRICE, PANCAKE_MAX_EXTRA_TOPPINGS, PANCAKE_ICE_CREAM_PRICE, pancakeHasIceCream } from '../lib/menu';
import AddToHomeBanner from '../components/AddToHomeBanner';
import ArrivalPanel from '../components/ArrivalPanel';
import MobileTabBar from '../components/MobileTabBar';
import { getSupabaseAdmin } from '../lib/supabaseAdmin';

// Loads the shop settings (and today's booked-slot counts) on the SERVER so
// they're baked into the page before it reaches the phone. Without this the
// page painted once with no settings, then again a beat later when the
// client-side /api/settings fetch came back (tabs popping in, times and
// sold-out flags changing) — the lag when tapping Order from Home. Same fix
// as Home and Catering. Next.js strips this (and the Supabase import) from
// the browser bundle.
export async function getServerSideProps({ query } = {}) {
  // ?preview=1 / ?preview=live is the admin's "Order page preview" screen.
  const previewMode = query?.preview === '1' ? 'form' : query?.preview === 'live' ? 'live' : null;
  let initialSettings = null;
  let initialSlots = null;
  try {
    const supabase = getSupabaseAdmin();
    const dateKey = todayDateKey();
    const [settingsRes, ordersRes] = await Promise.all([
      supabase.from('shop_settings').select('*').eq('id', 1).single(),
      supabase.from('orders').select('pickup_time').eq('pickup_date', dateKey),
    ]);
    if (!settingsRes.error) initialSettings = settingsRes.data;
    if (!ordersRes.error && initialSettings) {
      const counts = {};
      for (const o of ordersRes.data || []) counts[o.pickup_time] = (counts[o.pickup_time] || 0) + 1;
      initialSlots = { counts, slotLimit: initialSettings.slot_limit ?? 3, date: dateKey };
    }
  } catch (e) {
    // Supabase unreachable — fall back to the client-side fetches below.
  }
  return { props: { initialSettings, initialSlots, previewMode } };
}

const ONESIGNAL_APP_ID = process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID;

// Little picture tile shown beside each flavor.
const BASE_THUMB = {
  regular: { e: '🍓', c: '#F7CCD6' },
  raffaello: { e: '🥥', c: '#F3E6EA' },
  biscoff: { e: '🍪', c: '#F0C98A' },
  ferrero: { e: '🍫', c: '#D9A98A' },
  bananapudding: { e: '🍌', c: '#F8E08A' },
  gansito: { img: '/gansito.png', c: '#F4A9B4' },
};
const priceLabel = (n) => (Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`);

const BASE_DESC = {
  regular: {
    en: 'Homemade sweet cream + 3 toppings of your choice',
    es: 'Crema dulce casera + 3 toppings a tu elección',
  },
  raffaello: {
    en: 'White chocolate sweet cream, coconut & almonds + homemade sweet cream',
    es: 'Crema dulce de chocolate blanco, coco y almendras + crema dulce casera',
  },
  biscoff: {
    en: 'Homemade sweet cream + cookie crumbs + cookie butter drizzle, topped with a Biscoff cookie',
    es: 'Crema dulce casera + migas de galleta + drizzle de mantequilla de galleta, cubierto con una galleta Biscoff',
  },
  ferrero: {
    en: 'Homemade sweet cream + walnuts + Nutella drizzle topped with whipped cream and a Ferrero Rocher chocolate',
    es: 'Crema dulce casera + nueces + drizzle de Nutella, cubierto con crema batida y un chocolate Ferrero Rocher',
  },
  bananapudding: {
    en: 'Homemade sweet cream + banana pudding topped with Nilla wafer cookie crumbs',
    es: 'Crema dulce casera + pudín de plátano, cubierto con migas de galleta Nilla wafer',
  },
  gansito: {
    en: 'Homemade sweet cream + chocolate sprinkles + chocolate & strawberry drizzle topped with a Gansito',
    es: 'Crema dulce casera + chispas de chocolate + drizzle de chocolate y fresa, cubierto con un Gansito',
  },
};

// Banana Pudding and Gansito cups come with a flavored rim around the top
// of the cup (like a michelada rim) — separate from the toppings/syrup
// selected inside. Shown as a heads-up popup when that flavor is picked.
const RIM_INFO = {
  bananapudding: {
    en: 'This cup comes with a lechera & crushed Nilla wafer rim.',
    es: 'Este vaso viene con un borde de lechera y galleta Nilla triturada.',
  },
  gansito: {
    en: 'This cup comes with a Nutella & chocolate sprinkle rim.',
    es: 'Este vaso viene con un borde de Nutella y chispas de chocolate.',
  },
};

const TOPPING_LABELS = {
  'Whipped Cream': { en: 'Whipped Cream', es: 'Crema Batida' },
  'Fruity Pebbles': { en: 'Fruity Pebbles', es: 'Fruity Pebbles' },
  'Wafer Cookie': { en: 'Wafer Cookie', es: 'Galleta de Barquillo' },
  'Almonds': { en: 'Almonds', es: 'Almendras' },
  'Granola': { en: 'Granola', es: 'Granola' },
  'Oreo': { en: 'Oreo', es: 'Oreo' },
  'Coconut Flakes': { en: 'Coconut Flakes', es: 'Coco Rallado' },
  'Mini Marshmallows': { en: 'Mini Marshmallows', es: 'Bombones Pequeños' },
  'Cheesecake': { en: 'Cheesecake', es: 'Pastel de Queso' },
  'Ice Cream': { en: 'Ice Cream', es: 'Helado' },
  // Mini pancake toppings (the ones that overlap with cup toppings above
  // keep their labels there).
  'Banana': { en: 'Banana', es: 'Plátano' },
  'Strawberry': { en: 'Strawberry', es: 'Fresa' },
  'Cinnamon Toast Crunch': { en: 'Cinnamon Toast Crunch', es: 'Cinnamon Toast Crunch' },
  'Biscoff': { en: 'Biscoff', es: 'Biscoff' },
  'Powdered Sugar': { en: 'Powdered Sugar', es: 'Azúcar Glass' },
};

const SYRUP_LABELS = {
  Chocolate: { en: 'Chocolate', es: 'Chocolate' },
  Caramel: { en: 'Caramel', es: 'Caramelo' },
  Lechera: { en: 'Lechera', es: 'Lechera' },
  Nutella: { en: 'Nutella', es: 'Nutella' },
  Strawberry: { en: 'Strawberry', es: 'Fresa' },
};

// A cup's `toppings` array can carry the same "always extra" topping name
// more than once (one entry per unit — see addToppingUnit below). This
// turns that into a readable list like "Sprinkles, Cheesecake ×2" instead
// of listing the same name twice, for every place a topping list is shown
// back to the customer (the cart so far, a past-order suggestion, the
// final review sheet).
function summarizeToppings(list, lang) {
  const order = [];
  const counts = new Map();
  (list || []).forEach((name) => {
    if (!counts.has(name)) { counts.set(name, 0); order.push(name); }
    counts.set(name, counts.get(name) + 1);
  });
  return order
    .map((name) => {
      const label = TOPPING_LABELS[name] ? TOPPING_LABELS[name][lang] : name;
      const count = counts.get(name);
      return count > 1 ? `${label} ×${count}` : label;
    })
    .join(', ');
}

const PICKUP_ADDRESS = '1526 W Bonnie View Dr, Rialto, CA 92376';
const ZELLE_PHONE = '(909) 725-2384';

// Keeps a phone number on one line: the browser may break a sentence anywhere,
// but never inside the number (no more "(909) 725-" / "2384" splits).
function keepPhoneTogether(text, phoneStr) {
  const parts = String(text).split(phoneStr);
  if (parts.length < 2) return text;
  return parts.flatMap((part, i) => (i === 0 ? [part] : [<span key={i} style={{ whiteSpace: 'nowrap' }}>{phoneStr}</span>, part]));
}

// Pickup address becomes a tappable link: Apple devices open Apple Maps,
// everything else opens Google Maps (which hands off to the Google Maps app
// on Android). Both URLs are already filled in with the shop's address.
function isAppleDevice() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && 'ontouchend' in document);
}
function pickupMapsUrl(apple) {
  return apple
    ? `https://maps.apple.com/?q=${encodeURIComponent('Fresas con Crema')}&address=${encodeURIComponent(PICKUP_ADDRESS)}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(PICKUP_ADDRESS)}`;
}

// "Save us to your contacts" card on the order-confirmation screen. Once a
// customer taps Add we never show it again on this device; "Not now" hides it
// for 30 days so repeat customers aren't nagged on every order.
const CONTACT_FILE = '/fresas-con-crema.vcf';
const CONTACT_KEY = 'fresasContactCard';
function contactCardHidden() {
  try {
    const v = window.localStorage.getItem(CONTACT_KEY);
    if (!v) return false;
    if (v === 'saved') return true;
    return Date.now() < Number(v);
  } catch (e) {
    return false;
  }
}
function rememberContactCard(saved) {
  try {
    window.localStorage.setItem(CONTACT_KEY, saved ? 'saved' : String(Date.now() + 30 * 24 * 60 * 60 * 1000));
  } catch (e) {}
}

// Formats digits as the customer types into (xxx) xxx-xxxx, so the area
// code is always easy to spot. Keeps just the first 10 digits typed —
// extra characters (letters, extra digits) are dropped rather than
// blocking input.
function formatPhoneInput(value) {
  const digits = value.replace(/\D/g, '').slice(0, 10);
  if (digits.length === 0) return '';
  if (digits.length < 4) return `(${digits}`;
  if (digits.length < 7) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

// Capitalizes the first letter as the customer types their name, so they
// don't have to think about it — everything after that first letter is
// left exactly as typed.
function capitalizeFirst(value) {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

const STR = {
  en: {
    title: 'Fresas con Crema — Build Your Cup',
    seoTitle: 'Order Fresas con Crema Online · Lovely Fresitas, Rialto CA',
    seoDesc: 'Build your fresas con crema cup online — pick your flavor, size and toppings, choose a pickup time and pay with Zelle or cash. Lovely Fresitas, Rialto, CA.',
    heroTag: 'Build your cup · Rialto, CA',
    cupSize: 'Cup size',
    cupSizeHint: 'Choose 12 oz or 24 oz — prices update automatically',
    pickBase: 'Pick your flavor',
    pickBaseHint: 'Every cup has homemade sweet cream',
    placeAnOrder: 'Place an order',
    cartTitle: 'Your cart',
    cartEmpty: 'Nothing here yet. Pick a flavor and your choices show up here.',
    cartTotal: 'Total',
    startOver: 'Start over',
    startOverQ: 'Start over?',
    startOverBody: 'This clears your cart and everything you picked.',
    startOverYes: 'Yes, start over',
    startOverKeep: 'Keep my order',
    cartClose: 'Close',
    freshStart: 'Fresh start! 🍓',
    soldOut: 'Sold out today',
    fresasSoldOutTitle: 'Fresas are sold out for today 🍓',
    toppings: 'Toppings',
    toppingsHint: 'Cheesecake & Ice Cream are always +$1 — tap +/- to add extra scoops. Any other extra topping is +$1.',
    freeNote: (used, total) => `${used} of ${total} free toppings used`,
    addOneTopping: (name) => `Add one more ${name}`,
    removeOneTopping: (name) => `Remove one ${name}`,
    syrup: 'Drizzle',
    syrupHint: "Pick as many as you'd like — no extra charge",
    howMany: 'How many cups?',
    pickupTime: 'Pickup time',
    pickupHint: (dateLabel, start, end) => `${dateLabel} pickup window: ${start} – ${end}`,
    noTimesToday: "No more pickup times available today — please choose another date.",
    closedThatDay: "We're closed that day — please choose another date.",
    pickupDateLabel: 'Pickup date',
    pickupDateHint: 'Order for today, or pick a future date.',
    cateringTitle: '🎉 Catering',
    cateringAvailable: (days) => `Available for catering on ${days}.`,
    yourInfo: 'Your info',
    name: 'Name',
    namePlaceholder: "Who's this order for?",
    phone: 'Phone number',
    phonePlaceholder: 'Optional',
    phonePlaceholderRequired: 'Required',
    phoneHint: "Optional — you can place an order without it. If you enter it, we'll text you an order confirmation and a message when your order is ready. Up to 2 messages per order. Msg & data rates may apply. Reply STOP to opt out.",
    phoneHintRequired: "Required — we'll text you an order confirmation and a message when your order is ready. Up to 2 messages per order. Msg & data rates may apply. Reply STOP to opt out.",
    phoneRequiredError: 'Please enter a valid phone number to place your order.',
    phonePolicyLinks: (privacyHref, termsHref) => (
      <>
        By entering your number, you agree to our <a href={privacyHref} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--maroon)', fontWeight: 700 }}>Privacy Policy</a> and <a href={termsHref} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--maroon)', fontWeight: 700 }}>Terms</a>.
      </>
    ),
    repeatTitle: 'Want one of your recent orders again?',
    repeatUse: 'Use this order',
    repeatDismiss: 'No thanks',
    notes: 'Notes (optional)',
    notesPlaceholder: 'Anything we should know? Allergies, etc.',
    questions: 'Questions? Call or text',
    total: 'Total',
    subtotal: 'Subtotal',
    promoLabel: 'Promo code',
    promoPlaceholder: 'Enter code',
    promoHint: 'Tap Apply to use your code — it won’t be applied automatically.',
    promoApply: 'Apply',
    promoChecking: 'Checking…',
    promoAppliedNote: 'Promo applied',
    promoRemove: 'Remove',
    promoDiscountLine: (code) => `Promo (${code})`,
    promoStale: 'Your order changed, so please re-apply your promo code.',
    dealStart: 'Buy 3, get the 4th free! 🎁',
    dealOneMore: 'Add 1 more cup, it’s free! 🎁',
    dealUnlocked: (n) => (n === 1 ? 'You unlocked a free cup! 🎉' : `You unlocked ${n} free cups! 🎉`),
    dealSubStart: 'Every 4th cup is on us. Your cheapest cup is the free one.',
    dealSubNext: (need) => `Add ${need} more cup${need === 1 ? '' : 's'} for another free one.`,
    dealSubWon: 'Your cheapest cup is on us.',
    dealLine: (n, label) => (n === 1 ? `🎁 4th cup free (${label})` : `🎁 ${n} free cups`),
    dealSaved: (amt) => `You saved $${amt}`,
    dealNoCombine: 'Promo codes can’t be combined with the free-cup deal.',
    dealPromoInUse: 'Your promo code is being used instead of the free-cup deal.',
    free: 'FREE',
    reviewOrder: 'Review order',
    addAnotherCup: '+ Add a Cup',
    tabCups: '🍓 Fresas',
    tabPancakes: '🥞 Mini Pancakes',
    tabNew: 'NEW',
    pancakeHeroTitle: 'Mini Pancakes',
    pancakeHeroTag: 'Fluffy mini pancakes, made fresh to order · Rialto, CA',
    pancakeSizeTitle: 'How many pancakes?',
    pancakeSizeHint: 'Fluffy mini pancakes, made fresh to order',
    pancakeCount: (n) => `${n} mini pancakes`,
    tabKitty: 'Hello Kitty',
    kittyHeroTitle: 'Hello Kitty Pancakes',
    kittySizeTitle: 'Hello Kitty Pancakes',
    kittySizeHint: 'Fluffy, made to order',
    kittyName: (n) => (n === 4 ? 'Mini plate' : 'Plate'),
    kittyDesc: (n) => (n === 4 ? '4 Hello Kitty pancakes + 5 mini pancakes' : ''),
    kittyPlateDesc: '5 Hello Kitty pancakes + 10 mini pancakes, 4 toppings of your choice and 2 drizzles',
    iceCreamTitle: 'Ice cream',
    iceCreamLabel: (p) => `🍦 Add ice cream (+$${p.toFixed(0)})`,
    iceCreamLine: (amt) => `Ice cream (+$${amt.toFixed(2)})`,
    pancakeIncludes: (tp, dr) => `Choose ${tp} toppings + ${dr} ${dr === 1 ? 'drizzle' : 'drizzles'}`,
    pancakeToppingsHint: (n) => `Choose up to ${n} toppings`,
    pancakeToppingsHintExtra: (n, m, p) => `${n} included, then +$${p.toFixed(2)} each (up to ${m} extra)`,
    pancakeExtraLine: (n, amt) => `${n} extra ${n === 1 ? 'topping' : 'toppings'} (+$${amt.toFixed(2)})`,
    pancakeExtraLabel: 'Extra toppings',
    pancakeDrizzleHint: (n) => `Choose up to ${n} ${n === 1 ? 'drizzle' : 'drizzles'}`,
    pancakeToppingsChosen: (a, b) => `${a} of ${b} toppings chosen`,
    pancakeDrizzlesChosen: (a, b) => `${a} of ${b} ${b === 1 ? 'drizzle' : 'drizzles'} chosen`,
    pancakeDrizzleTitle: 'Drizzle',
    pancakeFreshNote: 'Made fresh to order. Pickup times may take a few extra minutes.',
    howManyPacks: 'How many packs?',
    addAnotherPancakes: '+ Add Pancakes',
    yourItemsSoFar: (count) => `Your order so far (${count} item${count === 1 ? '' : 's'})`,
    promoCupsOnly: 'Promo codes apply to cups only, not mini pancakes.',
    pancakePackLabel: 'Pack',
    yourCupsSoFar: (count) => `Your order so far (${count} cup${count === 1 ? '' : 's'})`,
    remove: 'Remove',
    cupLineLabel: (name, size) => `${name} (${size})`,
    yourOrder: 'Your order',
    base: 'Base',
    cupSizeLabel: 'Size',
    pickup: 'Pickup',
    none: 'None',
    payment: 'Payment',
    zelle: 'Zelle',
    cashAtPickup: 'Cash at pickup',
    zelleInstructions: (total, phone, name) =>
      `Send $${total} via Zelle to ${phone}, and include your name (${name}) in the Zelle note so we can match it to your order.`,
    zelleCheckbox: (total, phone) => `I've sent $${total} via Zelle to ${phone}`,
    cashInstructions: (total) => `Have $${total} in cash ready when you pick up your order.`,
    cashCheckbox: (total) => `I understand I'll pay $${total} cash at pickup`,
    yourNamePlaceholder: 'your name',
    keepEditing: 'Keep editing',
    sending: 'Sending…',
    placeOrder: 'Place order',
    confirmPaymentFirst: 'Confirm payment above to continue',
    genericError: "Something went wrong sending your order — please try again, or text us directly.",
    orderSent: '🍓 Order sent!',
    orderNumberLabel: (num, custName) => `Order #${num}${custName ? ` — ${custName}` : ''}`,
    orderSentBody: (pickup) => (
      <>We got your order for pickup at <strong>{pickup}</strong>. See you soon!</>
    ),
    pickupLocation: 'Pickup location:',
    openInMaps: (apple) => (apple ? 'Apple Maps' : 'Google Maps'),
    contactTitle: 'Save us to your contacts',
    contactBody: 'Save our texting number so your order updates show up as Fresas con Crema, and keep our Instagram handy.',
    contactBtn: 'Add to contacts',
    contactNotNow: 'Not now',
    zelleFollowUp: (total, phone) => `We'll confirm once your $${total} Zelle payment to ${phone} comes through.`,
    cashFollowUp: (total) => `Have $${total} in cash ready at pickup.`,
    autoReturn: (secs) => `Returning to the order page in ${secs}s…`,
    notifyTitle: 'Get notified about deals',
    notifyBody: "We'll send you a quick alert when there's a new promo code or flavor — no spam, turn it off anytime.",
    notifyBtn: 'Turn on notifications',
    notifyNoThanks: 'No thanks',
    notifyIosTitle: 'Add to your Home Screen to get notified',
    notifyIosBody: 'iPhone needs the app added to your Home Screen first (tap Share, then "Add to Home Screen"), then reopen it from there to turn on alerts.',
    notifyGotIt: 'Got it',
    notifyDenied: "Notifications weren't allowed. Check your browser's site settings (🔒 icon in the address bar) and allow notifications for this site.",
    notifyGenericError: 'Something went wrong turning on notifications — please try again.',
    notifySettingUp: 'Still setting up notifications — give it a second and try again.',
    notifyLoading: 'Loading…',
    walnutWarning: '⚠️ Allergy notice: Ferrero Rocher Fresas con Crema contains walnuts.',
    allergyTitle: '🥜 Allergy Notice',
    rimTitle: '🥤 Heads Up!',
    rimPrompt: 'Would you like the rim on your cup?',
    rimSpillWarning: '⚠️ Cups with the rim come without a lid.',
    rimLabel: 'Cup rim',
    rimYes: 'Yes, add it',
    rimNo: 'No, skip it',
    gotIt: 'Got it',
    closedTitle: "We're closed right now",
    closedDefault: "We're not taking orders right now — please check back soon!",
    closedReopensAt: (when) => `We'll be back ${when}!`,
    fullSuffix: ' (FULL)',
  },
  es: {
    title: 'Fresas con Crema — Arma tu Vaso',
    seoTitle: 'Ordena Fresas con Crema en línea · Lovely Fresitas, Rialto CA',
    seoDesc: 'Arma tu vaso de fresas con crema en línea — elige sabor, tamaño y toppings, escoge tu hora para recoger y paga con Zelle o efectivo. Lovely Fresitas, Rialto, CA.',
    heroTag: 'Arma tu vaso · Rialto, CA',
    cupSize: 'Tamaño del vaso',
    cupSizeHint: 'Elige 12 oz o 24 oz — los precios se actualizan automáticamente',
    pickBase: 'Elige tu sabor',
    pickBaseHint: 'Todos llevan crema dulce casera',
    placeAnOrder: 'Haz tu pedido',
    cartTitle: 'Tu carrito',
    cartEmpty: 'Aún no hay nada. Elige un sabor y tus opciones aparecen aquí.',
    cartTotal: 'Total',
    startOver: 'Empezar de nuevo',
    startOverQ: '¿Empezar de nuevo?',
    startOverBody: 'Esto borra tu carrito y todo lo que elegiste.',
    startOverYes: 'Sí, empezar de nuevo',
    startOverKeep: 'Conservar mi orden',
    cartClose: 'Cerrar',
    freshStart: '¡Nuevo comienzo! 🍓',
    soldOut: 'Agotado hoy',
    fresasSoldOutTitle: 'Las fresas están agotadas por hoy 🍓',
    toppings: 'Toppings',
    toppingsHint: 'Pastel de queso y helado siempre son +$1 — toca +/- para agregar más. Cualquier otro topping extra es +$1.',
    freeNote: (used, total) => `${used} de ${total} toppings gratis usados`,
    addOneTopping: (name) => `Agregar otro ${name}`,
    removeOneTopping: (name) => `Quitar un ${name}`,
    syrup: 'Salsa',
    syrupHint: 'Elige los que quieras — sin costo extra',
    howMany: '¿Cuántos vasos?',
    pickupTime: 'Hora de recogida',
    pickupHint: (dateLabel, start, end) => `Horario de recogida (${dateLabel}): ${start} – ${end}`,
    noTimesToday: 'Ya no hay horarios de recogida disponibles hoy — elige otra fecha.',
    closedThatDay: 'Ese día estamos cerrados — elige otra fecha.',
    pickupDateLabel: 'Fecha de recogida',
    pickupDateHint: 'Ordena para hoy, o elige una fecha futura.',
    cateringTitle: '🎉 Catering',
    cateringAvailable: (days) => `Disponible para catering los ${days}.`,
    yourInfo: 'Tu información',
    name: 'Nombre',
    namePlaceholder: '¿Para quién es esta orden?',
    phone: 'Número de teléfono',
    phonePlaceholder: 'Opcional',
    phonePlaceholderRequired: 'Requerido',
    phoneHint: 'Opcional — puedes ordenar sin él. Si lo ingresas, te enviaremos una confirmación de orden y un mensaje cuando esté lista para recoger. Hasta 2 mensajes por orden. Aplican tarifas de mensajes y datos. Responde STOP para cancelar.',
    phoneHintRequired: 'Requerido — te enviaremos una confirmación de orden y un mensaje cuando esté lista para recoger. Hasta 2 mensajes por orden. Aplican tarifas de mensajes y datos. Responde STOP para cancelar.',
    phoneRequiredError: 'Por favor ingresa un número de teléfono válido para hacer tu orden.',
    phonePolicyLinks: (privacyHref, termsHref) => (
      <>
        Al ingresar tu número, aceptas nuestra <a href={privacyHref} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--maroon)', fontWeight: 700 }}>Política de Privacidad</a> y <a href={termsHref} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--maroon)', fontWeight: 700 }}>Términos</a>.
      </>
    ),
    repeatTitle: '¿Quieres pedir uno de tus pedidos recientes?',
    repeatUse: 'Usar esta orden',
    repeatDismiss: 'No, gracias',
    notes: 'Notas (opcional)',
    notesPlaceholder: '¿Algo que debamos saber? Alergias, etc.',
    questions: 'Preguntas? Llama o envía un mensaje',
    total: 'Total',
    subtotal: 'Subtotal',
    promoLabel: 'Código de promoción',
    promoPlaceholder: 'Ingresa el código',
    promoHint: 'Toca Aplicar para usar tu código — no se aplica automáticamente.',
    promoApply: 'Aplicar',
    promoChecking: 'Verificando…',
    promoAppliedNote: 'Promoción aplicada',
    promoRemove: 'Quitar',
    promoDiscountLine: (code) => `Promoción (${code})`,
    promoStale: 'Tu orden cambió — vuelve a aplicar tu código de promoción.',
    dealStart: '¡Compra 3 y el 4to es gratis! 🎁',
    dealOneMore: '¡Agrega 1 vaso más, es gratis! 🎁',
    dealUnlocked: (n) => (n === 1 ? '¡Ganaste un vaso gratis! 🎉' : `¡Ganaste ${n} vasos gratis! 🎉`),
    dealSubStart: 'Cada 4to vaso es gratis. Tu vaso más barato es el gratis.',
    dealSubNext: (need) => `Agrega ${need} vaso${need === 1 ? '' : 's'} más para otro gratis.`,
    dealSubWon: 'Tu vaso más barato va por nuestra cuenta.',
    dealLine: (n, label) => (n === 1 ? `🎁 4to vaso gratis (${label})` : `🎁 ${n} vasos gratis`),
    dealSaved: (amt) => `Ahorraste $${amt}`,
    dealNoCombine: 'Los códigos de promoción no se combinan con la oferta del vaso gratis.',
    dealPromoInUse: 'Se está usando tu código de promoción en lugar de la oferta del vaso gratis.',
    free: 'GRATIS',
    reviewOrder: 'Revisar orden',
    addAnotherCup: '+ Agregar Vaso',
    tabCups: '🍓 Fresas',
    tabPancakes: '🥞 Mini Pancakes',
    tabNew: 'NUEVO',
    pancakeHeroTitle: 'Mini Pancakes',
    pancakeHeroTag: 'Mini pancakes esponjositos, hechos al momento · Rialto, CA',
    pancakeSizeTitle: '¿Cuántos pancakes?',
    pancakeSizeHint: 'Mini pancakes esponjositos, hechos al momento',
    pancakeCount: (n) => `${n} mini pancakes`,
    tabKitty: 'Hello Kitty',
    kittyHeroTitle: 'Hello Kitty Pancakes',
    kittySizeTitle: 'Hello Kitty Pancakes',
    kittySizeHint: 'Esponjosos, hechos al momento',
    kittyName: (n) => (n === 4 ? 'Mini plato' : 'Plato'),
    kittyDesc: (n) => (n === 4 ? '4 pancakes de Hello Kitty + 5 mini pancakes' : ''),
    kittyPlateDesc: '5 pancakes de Hello Kitty + 10 mini pancakes, 4 toppings a tu elección y 2 salsas',
    iceCreamTitle: 'Helado',
    iceCreamLabel: (p) => `🍦 Agregar helado (+$${p.toFixed(0)})`,
    iceCreamLine: (amt) => `Helado (+$${amt.toFixed(2)})`,
    pancakeIncludes: (tp, dr) => `Elige ${tp} toppings + ${dr} ${dr === 1 ? 'salsa' : 'salsas'}`,
    pancakeToppingsHint: (n) => `Elige hasta ${n} toppings`,
    pancakeToppingsHintExtra: (n, m, p) => `${n} incluidos, luego +$${p.toFixed(2)} cada uno (hasta ${m} extra)`,
    pancakeExtraLine: (n, amt) => `${n} ${n === 1 ? 'topping extra' : 'toppings extra'} (+$${amt.toFixed(2)})`,
    pancakeExtraLabel: 'Toppings extra',
    pancakeDrizzleHint: (n) => `Elige hasta ${n} ${n === 1 ? 'salsa' : 'salsas'}`,
    pancakeToppingsChosen: (a, b) => `${a} de ${b} toppings elegidos`,
    pancakeDrizzlesChosen: (a, b) => `${a} de ${b} ${b === 1 ? 'salsa' : 'salsas'} elegidas`,
    pancakeDrizzleTitle: 'Salsa',
    pancakeFreshNote: 'Hechos al momento. La hora de recogida puede tardar unos minutos más.',
    howManyPacks: '¿Cuántos paquetes?',
    addAnotherPancakes: '+ Agregar Pancakes',
    yourItemsSoFar: (count) => `Tu orden hasta ahora (${count} artículo${count === 1 ? '' : 's'})`,
    promoCupsOnly: 'Los códigos de promoción aplican solo a vasos, no a mini pancakes.',
    pancakePackLabel: 'Paquete',
    yourCupsSoFar: (count) => `Tu orden hasta ahora (${count} vaso${count === 1 ? '' : 's'})`,
    remove: 'Quitar',
    cupLineLabel: (name, size) => `${name} (${size})`,
    yourOrder: 'Tu orden',
    base: 'Base',
    cupSizeLabel: 'Tamaño',
    pickup: 'Recogida',
    none: 'Ninguno',
    payment: 'Pago',
    zelle: 'Zelle',
    cashAtPickup: 'Efectivo al recoger',
    zelleInstructions: (total, phone, name) =>
      `Envía $${total} por Zelle a ${phone}, e incluye tu nombre (${name}) en la nota de Zelle para poder identificar tu orden.`,
    zelleCheckbox: (total, phone) => `Ya envié $${total} por Zelle a ${phone}`,
    cashInstructions: (total) => `Ten $${total} en efectivo listos cuando recojas tu orden.`,
    cashCheckbox: (total) => `Entiendo que pagaré $${total} en efectivo al recoger`,
    yourNamePlaceholder: 'tu nombre',
    keepEditing: 'Seguir editando',
    sending: 'Enviando…',
    placeOrder: 'Realizar orden',
    confirmPaymentFirst: 'Confirma el pago arriba para continuar',
    genericError: 'Algo salió mal al enviar tu orden — por favor intenta de nuevo, o envíanos un mensaje de texto.',
    orderSent: '🍓 ¡Orden enviada!',
    orderNumberLabel: (num, custName) => `Orden #${num}${custName ? ` — ${custName}` : ''}`,
    orderSentBody: (pickup) => (
      <>Recibimos tu orden para recoger a las <strong>{pickup}</strong>. ¡Nos vemos pronto!</>
    ),
    pickupLocation: 'Lugar de recogida:',
    openInMaps: (apple) => (apple ? 'Apple Maps' : 'Google Maps'),
    contactTitle: 'Guárdanos en tus contactos',
    contactBody: 'Guarda nuestro número de texto para que tus avisos de orden aparezcan como Fresas con Crema, y ten a la mano nuestro Instagram.',
    contactBtn: 'Agregar a contactos',
    contactNotNow: 'Ahora no',
    zelleFollowUp: (total, phone) => `Confirmaremos tu orden cuando llegue tu pago de $${total} por Zelle a ${phone}.`,
    cashFollowUp: (total) => `Ten $${total} en efectivo listos al recoger.`,
    autoReturn: (secs) => `Volviendo a la página de orden en ${secs}s…`,
    notifyTitle: 'Entérate de nuestras promociones',
    notifyBody: 'Te avisaremos cuando haya un nuevo código de descuento o sabor — sin spam, puedes desactivarlo cuando quieras.',
    notifyBtn: 'Activar notificaciones',
    notifyNoThanks: 'Ahora no',
    notifyIosTitle: 'Agrega esto a tu pantalla de inicio para recibir avisos',
    notifyIosBody: 'En iPhone primero debes agregar la app a tu pantalla de inicio (toca Compartir, luego "Agregar a inicio"), y ábrela desde ahí para activar los avisos.',
    notifyGotIt: 'Entendido',
    notifyDenied: 'No se permitieron las notificaciones. Revisa la configuración del sitio en tu navegador (ícono 🔒 en la barra de direcciones) y permite notificaciones para este sitio.',
    notifyGenericError: 'Algo salió mal al activar las notificaciones — intenta de nuevo.',
    notifySettingUp: 'Aún preparando las notificaciones — intenta de nuevo en un segundo.',
    notifyLoading: 'Cargando…',
    walnutWarning: '⚠️ Aviso de alergia: las Fresas con Crema estilo Ferrero Rocher contienen nueces (walnuts).',
    allergyTitle: '🥜 Aviso de Alergia',
    rimTitle: '🥤 ¡Aviso!',
    rimPrompt: '¿Quieres el borde en tu vaso?',
    rimSpillWarning: '⚠️ Los vasos con borde no llevan tapa.',
    rimLabel: 'Borde del vaso',
    rimYes: 'Sí, agrégalo',
    rimNo: 'No, sin borde',
    gotIt: 'Entendido',
    closedTitle: 'Estamos cerrados por ahora',
    closedDefault: 'No estamos tomando órdenes en este momento — ¡vuelve pronto!',
    closedReopensAt: (when) => `¡Regresamos ${when}!`,
    fullSuffix: ' (LLENO)',
  },
};

export default function Home({ initialSettings = null, initialSlots = null, previewMode = null }) {
  // Inside the admin preview frame: nothing can be ordered, the tab bar is
  // hidden, and 'form' mode shows the order form even while the shop is closed.
  const isPreview = !!previewMode;
  const [lang, setLang] = useState('en');

  // Remember the customer's language choice across pages (Home, Order,
  // Catering, Photos all share this) — read it on mount, and save it
  // whenever they switch.
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('fresasLang');
      if (saved === 'en' || saved === 'es') setLang(saved);
    } catch (e) {
      // localStorage unavailable — just keep the default
    }
  }, []);

  function changeLang(newLang) {
    setLang(newLang);
    try { window.localStorage.setItem('fresasLang', newLang); } catch (e) {}
  }
  const t = STR[lang];

  const [cupSize, setCupSize] = useState('12');
  const [base, setBase] = useState('regular');
  const [toppings, setToppings] = useState([]);
  const [syrups, setSyrups] = useState([]);
  const [qty, setQty] = useState(1);
  // Mini pancakes: which tab is showing, plus the pancake pack currently
  // being built (the same "builder + cart" idea as the cup above).
  const [mode, setMode] = useState('cups'); // 'cups' | 'pancakes'
  const [pSize, setPSize] = useState(20);
  const [pToppings, setPToppings] = useState([]);
  const [pDrizzles, setPDrizzles] = useState([]);
  const [pIce, setPIce] = useState(false);
  const [pQty, setPQty] = useState(1);
  const [cart, setCart] = useState([]); // other cups already added to this order
  const [pickupDate, setPickupDate] = useState(todayDateKey());
  const [pickup, setPickup] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [showSheet, setShowSheet] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('zelle');
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(null); // { code, discount_type, discount_amount, discountValue, subtotalAtApply }
  const [promoChecking, setPromoChecking] = useState(false);
  const [promoError, setPromoError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [contactDone, setContactDone] = useState(false);
  const [showCart, setShowCart] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [freshToast, setFreshToast] = useState(false);
  // Decided after mount so the server-rendered page and the phone agree on the maps link.
  const [appleDevice, setAppleDevice] = useState(false);
  useEffect(() => { setAppleDevice(isAppleDevice()); }, []);
  const [confirmedOrderNumber, setConfirmedOrderNumber] = useState(null);
  const [confirmedOrderId, setConfirmedOrderId] = useState(null);
  const [confirmedTotal, setConfirmedTotal] = useState(0);
  const [confirmedPaymentMethod, setConfirmedPaymentMethod] = useState('zelle');
  const [redirectSeconds, setRedirectSeconds] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [showWalnutAlert, setShowWalnutAlert] = useState(false);
  const [showFresasSoldOut, setShowFresasSoldOut] = useState(false);
  const [showRimAlert, setShowRimAlert] = useState(false);
  const [includeRim, setIncludeRim] = useState(true);
  const [shopStatus, setShopStatus] = useState(initialSettings); // null = still checking
  // Distinguishes "we asked and nothing's sold out" from "we haven't asked
  // yet" — shopStatus?.sold_out_flavors falls back to [] in both cases, so
  // without this the base/topping list would render as fully available for
  // the brief moment before /api/settings resolves, then flip to "Sold out
  // today" once it does. See the skeleton placeholders below.
  const settingsLoaded = shopStatus !== null;
  const [slotCounts, setSlotCounts] = useState(initialSlots?.counts || {});
  const [slotLimit, setSlotLimit] = useState(initialSlots?.slotLimit ?? 3);
  const [pastOrders, setPastOrders] = useState([]);
  const [showRepeatPrompt, setShowRepeatPrompt] = useState(false);
  const [repeatDismissed, setRepeatDismissed] = useState(false);
  const [nowTick, setNowTick] = useState(0);
  const [draftReady, setDraftReady] = useState(false);
  const [oneSignalReady, setOneSignalReady] = useState(false);
  const [notifyError, setNotifyError] = useState('');
  const [notifyResponded, setNotifyResponded] = useState(false);
  const [notifyNeedsHomeScreen, setNotifyNeedsHomeScreen] = useState(false);

  // The "get notified about deals" card on the confirmation screen: keep
  // showing it after every order until the customer actually taps one of
  // its two buttons (Turn on / No thanks) — checked once per page load.
  useEffect(() => {
    try {
      if (window.localStorage.getItem('fresasNotifyResponded')) {
        setNotifyResponded(true);
      }
      // iOS only supports web push for a site added to the Home Screen
      // and opened from there — a bare Safari tab can't show the native
      // permission prompt, so we point them to add it first instead.
      const ua = window.navigator.userAgent;
      const isIOSDevice = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && 'ontouchend' in document);
      const isStandalone = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
      if (isIOSDevice && !isStandalone) setNotifyNeedsHomeScreen(true);
    } catch (e) {
      // localStorage/UA sniffing unavailable — just skip
    }
  }, []);

  function markNotifyResponded() {
    setNotifyResponded(true);
    setNotifyError('');
    try { window.localStorage.setItem('fresasNotifyResponded', '1'); } catch (e) {}
  }

  // Tells the shop this phone has notifications on (for the admin count).
  function reportPushDevice(orderId) {
    const send = () => {
      try {
        const id = window.OneSignal?.User?.PushSubscription?.id;
        if (!id) return false;
        fetch('/api/push-devices', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ subscription_id: id, order_id: orderId || null }),
        }).catch(() => {});
        return true;
      } catch (e) {
        return false;
      }
    };
    // The subscription id can take a moment to exist right after permission is granted.
    if (!send()) setTimeout(send, 2500);
  }

  async function enableCustomerPush() {
    setNotifyError('');
    if (!window.OneSignal) {
      setNotifyError(t.notifySettingUp);
      return;
    }
    try {
      await window.OneSignal.Notifications.requestPermission();
      markNotifyResponded();
      let adminDevice = false;
      try { adminDevice = window.localStorage.getItem('fresasAdminDevice') === '1'; } catch (e) {}
      if (!adminDevice) {
        await window.OneSignal.User.addTag('role', 'customer');
        if (confirmedOrderId) await window.OneSignal.User.addTag('order_id', confirmedOrderId);
      }
      if (!window.OneSignal.Notifications.permission) {
        setNotifyError(t.notifyDenied);
      } else {
        reportPushDevice(confirmedOrderId);
      }
    } catch (e) {
      setNotifyError(t.notifyGenericError);
      markNotifyResponded();
    }
  }

  // A customer who already allowed notifications on an earlier order never
  // sees the opt-in card again, so tag their phone with each new order here.
  // That is how the "leave a review" push finds the right phone later.
  useEffect(() => {
    if (!submitted || !confirmedOrderId || !oneSignalReady) return;
    try {
      // The shop owner's own phone (signed in to Admin) entering an order for a
      // customer must not be tagged, or it gets that customer's review request.
      if (window.localStorage.getItem('fresasAdminDevice') === '1') return;
      if (window.OneSignal?.Notifications?.permission) {
        window.OneSignal.User.addTag('order_id', confirmedOrderId);
        reportPushDevice(confirmedOrderId);
      }
    } catch (e) {
      // push not available on this device — nothing to do
    }
  }, [submitted, confirmedOrderId, oneSignalReady]);

  // Restore an in-progress order (if any) from localStorage, so a
  // customer who navigates to Home and back to Order doesn't lose what
  // they'd already picked. Drafts older than 24 hours are ignored — a
  // stale draft from days ago would be more confusing than helpful.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem('fresasOrderDraft');
      if (raw) {
        const draft = JSON.parse(raw);
        if (draft && draft.savedAt && Date.now() - draft.savedAt < 24 * 60 * 60 * 1000) {
          if (draft.cupSize) setCupSize(draft.cupSize);
          if (draft.base) setBase(draft.base);
          if (Array.isArray(draft.toppings)) setToppings(draft.toppings.filter((x) => TOPPINGS.some((tp) => tp.name === x)));
          if (Array.isArray(draft.syrups)) setSyrups(draft.syrups);
          if (draft.qty) setQty(draft.qty);
          if (draft.includeRim !== undefined) setIncludeRim(draft.includeRim);
          if (draft.mode === 'cups' || draft.mode === 'pancakes' || draft.mode === 'kitty') setMode(draft.mode);
          if (pancakeSizeFor(draft.pSize)) setPSize(draft.pSize);
          if (Array.isArray(draft.pToppings)) setPToppings(draft.pToppings.filter((x) => PANCAKE_TOPPINGS.includes(x)));
          if (Array.isArray(draft.pDrizzles)) setPDrizzles(draft.pDrizzles.filter((x) => SYRUPS.includes(x)));
          if (draft.pQty) setPQty(draft.pQty);
          if (draft.pIce) setPIce(true);
          if (Array.isArray(draft.cart)) setCart(draft.cart);
          // A saved draft's pickup date can be yesterday's (or older) by the
          // time someone comes back to it — roll it forward to today rather
          // than restoring a date that's already passed.
          if (draft.pickupDate) setPickupDate(draft.pickupDate < todayDateKey() ? todayDateKey() : draft.pickupDate);
          if (draft.pickup) setPickup(draft.pickup);
          if (draft.name) setName(draft.name);
          if (draft.phone) setPhone(draft.phone);
          if (draft.notes) setNotes(draft.notes);
          if (draft.paymentMethod) setPaymentMethod(draft.paymentMethod);
        } else {
          window.localStorage.removeItem('fresasOrderDraft');
        }
      }
    } catch (e) {
      // localStorage unavailable (private browsing, etc.) — just skip restoring.
    }
    setDraftReady(true);
  }, []);

  // Save the in-progress order as it changes — but only once the restore
  // above has run, so we don't immediately overwrite a saved draft with
  // blank starting values.
  useEffect(() => {
    if (!draftReady) return;
    try {
      window.localStorage.setItem('fresasOrderDraft', JSON.stringify({
        cupSize, base, toppings, syrups, qty, includeRim, cart, pickupDate, pickup, name, phone, notes, paymentMethod,
        mode, pSize, pToppings, pDrizzles, pQty, pIce,
        savedAt: Date.now(),
      }));
    } catch (e) {
      // ignore — localStorage may be unavailable
    }
  }, [draftReady, cupSize, base, toppings, syrups, qty, includeRim, cart, pickupDate, pickup, name, phone, notes, paymentMethod, mode, pSize, pToppings, pDrizzles, pQty, pIce]);

  // Re-check which pickup times are still bookable once a minute, so a
  // slot that just passed disappears from the list on its own. Browsers
  // throttle setInterval heavily in a backgrounded tab, so a customer who
  // leaves this page open in another tab for a while (then comes back and
  // opens the dropdown) can otherwise still see already-passed times —
  // harmless (the server re-validates on submit and rejects a stale time),
  // but confusing. Recomputing immediately when the tab/window regains
  // focus closes that gap without waiting for the next 60s tick.
  //
  // This also re-fetches /api/settings on the same schedule now — same fix
  // as the Home page. Before, shopStatus was only ever fetched once (right
  // below, on mount), so an admin-side change (hours, open/closed, sold-out
  // flavors) made while a customer already had this page open never showed
  // up here until they reloaded. Orlando caught the same gap on Home when
  // he changed the closing time around 9pm and an already-open tab kept
  // showing the old hours; the order page had the identical gap underneath
  // its existing tick/visibility/focus machinery, which only forced a
  // re-render, so folding the settings re-fetch into it closes the gap here
  // too — within a minute at most instead of never.
  useEffect(() => {
    const refresh = () => {
      setNowTick((n) => n + 1);
      fetch('/api/settings')
        .then((r) => r.json())
        .then((j) => setShopStatus(j.settings))
        .catch(() => {});
    };
    const id = setInterval(refresh, 60000);
    const refreshNow = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', refreshNow);
    window.addEventListener('focus', refreshNow);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', refreshNow);
      window.removeEventListener('focus', refreshNow);
    };
  }, []);

  // Once an order is confirmed, count down 2 minutes then reload back to a
  // fresh order form — so a phone left open on the confirmation screen
  // doesn't just sit there indefinitely.
  useEffect(() => {
    if (!submitted) return;
    setRedirectSeconds(120);
    const id = setInterval(() => {
      setRedirectSeconds((s) => (s === null ? null : s - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [submitted]);

  useEffect(() => {
    if (redirectSeconds === 0) {
      window.location.reload();
    }
  }, [redirectSeconds]);

  // Before /api/settings resolves, shopStatus is still null, and
  // getAvailablePickupTimes/buildPickupTimes quietly fall back to
  // lib/menu.js's hardcoded DEFAULT_HOURS (a weekday start of 5:00 PM) so
  // there's always *something* to show. That's fine for display, but it's
  // exactly what caused the pickup time to default to 5:00 PM even after
  // the shop's real hours were changed to start at 3pm: the "keep pickup
  // valid" effect below ran on that first, fallback-based render, picked
  // 5:00 PM as the default, and then — once the real 3pm-start hours
  // loaded a moment later — left it alone, because 5:00 PM was *also* a
  // valid slot under the real schedule. Gating this on settingsLoaded
  // means availableTimes stays empty until the real hours are in hand, so
  // the very first real pick is always the real earliest slot, not
  // whatever the placeholder schedule happened to suggest first.
  const availableTimes = useMemo(
    () => (settingsLoaded ? getAvailablePickupTimes(pickupDate, shopStatus) : []),
    [pickupDate, nowTick, shopStatus, settingsLoaded]
  );

  // Keep the selected time valid: default to the first bookable slot, and
  // bump off of one that just passed while the page was open.
  useEffect(() => {
    if (availableTimes.length === 0) {
      setPickup('');
    } else if (!availableTimes.includes(pickup)) {
      setPickup(availableTimes[0]);
    }
  }, [availableTimes]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => r.json())
      .then((j) => setShopStatus(j.settings))
      .catch(() => setShopStatus({ is_open: true }));
  }, []);

  // If the currently selected flavor gets marked sold out, switch to the
  // first flavor that's still available.
  useEffect(() => {
    if (!shopStatus?.sold_out_flavors?.includes(base)) return;
    const available = BASES.find((b) => !shopStatus.sold_out_flavors.includes(b.id));
    if (available) setBase(available.id);
  }, [shopStatus, base]);

  // Drop any selected toppings/syrups that get marked sold out mid-session.
  useEffect(() => {
    if (!shopStatus) return;
    if (shopStatus.sold_out_toppings?.includes('Ice Cream')) setPIce(false);
    if (shopStatus.sold_out_toppings?.length) {
      setToppings((prev) => prev.filter((t) => !shopStatus.sold_out_toppings.includes(t)));
      setPToppings((prev) => prev.filter((t) => !shopStatus.sold_out_toppings.includes(t)));
    }
    if (shopStatus.sold_out_syrups?.length) {
      setSyrups((prev) => prev.filter((s) => !shopStatus.sold_out_syrups.includes(s)));
      setPDrizzles((prev) => prev.filter((s) => !shopStatus.sold_out_syrups.includes(s)));
    }
  }, [shopStatus]);

  // Reload slot availability whenever the customer changes the pickup date.
  useEffect(() => {
    fetch(`/api/slots?date=${pickupDate}`)
      .then((r) => r.json())
      .then((j) => {
        setSlotCounts(j.counts || {});
        setSlotLimit(j.slotLimit ?? 3);
      })
      .catch(() => {});
  }, [pickupDate]);

  // Repeat-customer lookup: once the phone number looks complete (10+
  // digits), check if this number has ordered before and offer up to 5
  // of their past distinct orders to quickly reorder from.
  useEffect(() => {
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10 || repeatDismissed) {
      setShowRepeatPrompt(false);
      return;
    }
    const handle = setTimeout(() => {
      fetch(`/api/last-order?phone=${digits}`)
        .then((r) => r.json())
        .then((j) => {
          if (j.orders?.length) {
            setPastOrders(j.orders);
            setShowRepeatPrompt(true);
          }
        })
        .catch(() => {});
    }, 500);
    return () => clearTimeout(handle);
  }, [phone, repeatDismissed]);

  function useLastOrder(order) {
    if (!order) return;
    // A past mini pancake order: refill the pancake builder instead.
    if (order.base === PANCAKE_BASE_NAME || order.base === KITTY_BASE_NAME) {
      const n = parseInt(order.cup_size, 10);
      if (pancakeSizeFor(n)) setPSize(n);
      setPToppings((order.toppings || []).filter((x) => PANCAKE_TOPPINGS.includes(x)));
      setPDrizzles((order.syrups || []).filter((x) => SYRUPS.includes(x)));
      if (order.payment_method) setPaymentMethod(order.payment_method);
      setMode(order.base === KITTY_BASE_NAME ? 'kitty' : 'pancakes');
      setShowRepeatPrompt(false);
      return;
    }
    setMode('cups');
    const matchedBase = BASES.find((b) => b.name === order.base);
    if (matchedBase) setBase(matchedBase.id);
    if (order.cup_size) setCupSize(order.cup_size.startsWith('24') ? '24' : '12');
    setToppings((order.toppings || []).filter((x) => TOPPINGS.some((tp) => tp.name === x)));
    setSyrups(order.syrups || []);
    if (order.payment_method) setPaymentMethod(order.payment_method);
    setShowRepeatPrompt(false);
  }

  const activeBase = BASES.find((b) => b.id === base);
  const isRimFlavor = base === 'bananapudding' || base === 'gansito';
  const basePrice = PRICES[cupSize][base];
  const perCup = basePrice + toppingsCost(base, toppings);
  const total = perCup * qty; // just the cup currently being built

  // Cost of one saved cart item (a cup already added to this order).
  function cartItemCost(item) {
    if (isPancakeItem(item)) return pancakeItemCost(item);
    const itemPerCup = PRICES[item.cupSize][item.base] + toppingsCost(item.base, item.toppings);
    return itemPerCup * item.qty;
  }
  // What the review screen (and the running total) shows: every cup
  // already added, PLUS the cup currently being built — shown live,
  // without committing it. This is what makes "Review Order" safe to
  // open and close repeatedly: it never changes anything, it just
  // previews what would be ordered right now.
  // If "Add a Cup" was just tapped and the builder is still sitting at
  // its untouched default (and there's already at least one cup in the
  // order), we don't count that blank slate as a second, unintended
  // cup — only a builder that's actually been customized counts.
  const isBuilderBlank = base === 'regular' && cupSize === '12' && toppings.length === 0 && syrups.length === 0 && qty === 1;
  const currentCupItem = { base, cupSize, toppings, syrups, qty, includeRim: isRimFlavor ? includeRim : true };
  // The pancake builder works the same way: its untouched default (20
  // pancakes, nothing picked) only counts when it's the active tab and the
  // order is otherwise empty. A builder on the other tab that has been
  // customized still counts, so switching tabs never silently drops it.
  const isPancakeBlank = (pSize === 20 || pSize === KITTY_COUNT) && pToppings.length === 0 && pDrizzles.length === 0 && pQty === 1 && !pIce;
  const currentPancakeItem = { kind: 'pancakes', size: pSize, toppings: pToppings, syrups: pDrizzles, qty: pQty, iceCream: pIce };
  const cupBuilderCounts = mode === 'cups' ? (cart.length === 0 || !isBuilderBlank) : !isBuilderBlank;
  const isPMode = mode === 'pancakes' || mode === 'kitty'; // either pancake tab (they share one builder)
  const pancakeBuilderCounts = isPMode ? (cart.length === 0 || !isPancakeBlank) : !isPancakeBlank;
  // "Start over" from the cart peek: puts every field back to how a brand-new
  // visit looks (same list the order-placed reset uses), clears the saved
  // draft, and scrolls to the top.
  function resetOrder() {
    setCart([]);
    setCupSize('12');
    setBase('regular');
    setToppings([]);
    setSyrups([]);
    setQty(1);
    setMode('cups');
    setPSize(20);
    setPToppings([]);
    setPDrizzles([]);
    setPIce(false);
    setPQty(1);
    setIncludeRim(true);
    setPickupDate(todayDateKey());
    setName('');
    setPhone('');
    setNotes('');
    setPaymentMethod('zelle');
    setPaymentConfirmed(false);
    setAppliedPromo(null);
    setPromoInput('');
    setPromoError('');
    setErrorMsg('');
    setShowSheet(false);
    setShowCart(false);
    setConfirmReset(false);
    try { window.localStorage.removeItem('fresasOrderDraft'); } catch (e) {}
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
    setFreshToast(true);
    setTimeout(() => setFreshToast(false), 1800);
  }

  const previewItems = [
    ...cart,
    ...(cupBuilderCounts ? [currentCupItem] : []),
    ...(pancakeBuilderCounts ? [currentPancakeItem] : []),
  ];
  const cupOnlyItems = previewItems.filter((item) => !isPancakeItem(item));
  const hasPancakes = previewItems.some(isPancakeItem);
  const orderTotal = previewItems.reduce((sum, item) => sum + cartItemCost(item), 0); // pre-discount subtotal
  // Promo codes and the free-cup deal only look at the cups; pancake packs
  // are added on top at full price. This is the number a promo is checked
  // against.
  const cupsSubtotal = cupOnlyItems.reduce((sum, item) => sum + cartItemCost(item), 0);
  // "Buy 3, get the 4th free" — automatic (no code) while the shop has it
  // switched on, and set aside whenever a promo code is applied instead
  // (the two never stack). The server recomputes this same number.
  const dealEnabled = !!shopStatus?.free_cup_deal;
  // Mini pancakes are hidden until the admin switches them on.
  const pancakesEnabled = !!shopStatus?.pancakes_enabled;
  const kittyEnabled = !!shopStatus?.kitty_pancakes_enabled;
  // Every fresas flavor is marked sold out: tapping the Fresas tab shows a popup instead.
  const cupsSoldOut = settingsLoaded && BASES.every((b) => (shopStatus?.sold_out_flavors || []).includes(b.id));
  // Land on a pancake tab instead of the (unavailable) Fresas tab.
  useEffect(() => {
    if (!cupsSoldOut || mode !== 'cups') return;
    if (pancakesEnabled) selectTab('pancakes');
    else if (kittyEnabled) selectTab('kitty');
  }, [cupsSoldOut, mode, pancakesEnabled, kittyEnabled]);
  const pancakeExtrasEnabled = (pancakesEnabled || kittyEnabled) && !!shopStatus?.pancake_extras_enabled;
  const pancakeToppingCap = (sz) => sz.toppings + (pancakeExtrasEnabled ? PANCAKE_MAX_EXTRA_TOPPINGS : 0);
  useEffect(() => {
    if (shopStatus && !pancakesEnabled && mode === 'pancakes') setMode('cups');
  }, [shopStatus, pancakesEnabled, mode]);
  useEffect(() => {
    if (shopStatus && !kittyEnabled && mode === 'kitty') setMode('cups');
  }, [shopStatus, kittyEnabled, mode]);
  // Home links here with ?tab=cups|pancakes|kitty so the matching tab opens
  // first. Applied once, after the saved draft is restored, and only for a
  // tab that is switched on.
  const tabApplied = useRef(false);
  useEffect(() => {
    if (tabApplied.current || !draftReady || !shopStatus) return;
    tabApplied.current = true;
    const want = new URLSearchParams(window.location.search).get('tab');
    if (!want) return;
    if (want === 'cups' || (want === 'pancakes' && pancakesEnabled) || (want === 'kitty' && kittyEnabled)) {
      selectTab(want);
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [draftReady, shopStatus, pancakesEnabled, kittyEnabled]);
  // A restored draft or repeat order can carry paid extras; trim them if the switch is off.
  // A restored draft can also carry more drizzles than the pack now allows.
  useEffect(() => {
    const sz = pancakeSizeFor(pSize);
    if (sz) setPDrizzles((prev) => (prev.length > sz.drizzles ? prev.slice(0, sz.drizzles) : prev));
  }, [pSize, pDrizzles.length]);
  useEffect(() => {
    if (!shopStatus || pancakeExtrasEnabled) return;
    const sz = pancakeSizeFor(pSize);
    if (sz) setPToppings((prev) => (prev.length > sz.toppings ? prev.slice(0, sz.toppings) : prev));
  }, [shopStatus, pancakeExtrasEnabled, pSize, pToppings.length]);
  const deal = freeCupDeal(cupOnlyItems.map((item) => ({ baseId: item.base, cupSize: item.cupSize, qty: item.qty })));
  const dealDiscount = dealEnabled && !appliedPromo ? deal.discount : 0;
  const discountValue = appliedPromo ? appliedPromo.discountValue : dealDiscount;
  const finalTotal = Math.max(0, orderTotal - discountValue); // what's actually owed/shown after a promo or the free-cup deal
  const dealProgress = deal.cupCount % FREE_CUP_EVERY; // cups counted toward the next free one
  const dealWon = deal.freeCount > 0 && dealProgress === 0;

  // The progress card: 4 slots, strawberries fill in as cups are added and
  // the last slot turns green once the free cup is unlocked.
  function renderDealBanner() {
    if (!dealEnabled) return null;
    const filled = dealWon ? FREE_CUP_EVERY : dealProgress;
    const need = FREE_CUP_EVERY - dealProgress;
    let title;
    let sub;
    if (deal.freeCount > 0) {
      title = t.dealUnlocked(deal.freeCount);
      sub = dealWon ? t.dealSubWon : t.dealSubNext(need);
    } else {
      title = need === 1 ? t.dealOneMore : t.dealStart;
      sub = t.dealSubStart;
    }
    return (
      <div className={`deal-banner${deal.freeCount > 0 ? ' won' : ''}`}>
        <div className="deal-top">
          <div className="deal-title">{title}</div>
          <div className="deal-count">{filled} / {FREE_CUP_EVERY}</div>
        </div>
        <div className="deal-dots">
          {Array.from({ length: FREE_CUP_EVERY }).map((_, i) => {
            const isGift = i === FREE_CUP_EVERY - 1;
            const on = i < filled;
            return (
              <div key={i} className={`deal-dot${on ? ' on' : ''}${isGift ? ' gift' : ''}`}>
                {isGift ? t.free : on ? '🍓' : ''}
              </div>
            );
          })}
        </div>
        <p>{appliedPromo ? t.dealPromoInUse : sub}</p>
      </div>
    );
  }

  // If the cart changes after a promo was applied, the discount may no
  // longer be right (a % off recalculates differently against a new
  // subtotal) — clear it and ask them to re-apply rather than silently
  // showing a stale number.
  useEffect(() => {
    if (appliedPromo && Math.abs(cupsSubtotal - appliedPromo.subtotalAtApply) > 0.001) {
      setAppliedPromo(null);
      setPromoError(t.promoStale);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cupsSubtotal]);

  // Adds the cup currently being built to the order, then resets the
  // builder so they can configure another one. Returns the new cart so
  // callers (like placeOrder) can use it immediately rather than waiting
  // on the next render.
  function addCurrentCupToCart() {
    const newItem = { base, cupSize, toppings, syrups, qty, includeRim: isRimFlavor ? includeRim : true };
    const nextCart = [...cart, newItem];
    setCart(nextCart);
    setBase('regular');
    setCupSize('12');
    setToppings([]);
    setSyrups([]);
    setQty(1);
    setIncludeRim(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return nextCart;
  }

  // Adds the pancake pack currently being built to the order, then resets
  // the pancake builder.
  function addCurrentPancakesToCart() {
    setCart((prev) => [...prev, { ...currentPancakeItem }]);
    setPSize(mode === 'kitty' ? KITTY_COUNT : 20);
    setPToppings([]);
    setPDrizzles([]);
    setPIce(false);
    setPQty(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Switching tabs. Mini Pancakes and Hello Kitty share one builder, so
  // moving between the two puts anything already picked into the order
  // first, then starts the other tab fresh.
  function selectTab(key) {
    if (key === 'cups' && cupsSoldOut) {
      setShowFresasSoldOut(true);
      return;
    }
    if (key === 'pancakes' || key === 'kitty') {
      const wantKitty = key === 'kitty';
      if (isKittySize(pSize) !== wantKitty) {
        if (!isPancakeBlank) setCart((prev) => [...prev, { ...currentPancakeItem }]);
        setPSize(wantKitty ? KITTY_COUNT : 20);
        setPToppings([]);
        setPDrizzles([]);
        setPIce(false);
        setPQty(1);
      }
    }
    setMode(key);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Picking a different size can lower the toppings/drizzles allowed, so
  // anything over the new limit is trimmed off the end.
  function changePancakeSize(count) {
    const sz = pancakeSizeFor(count);
    if (!sz) return;
    setPSize(count);
    setPToppings((prev) => prev.slice(0, pancakeToppingCap(sz)));
    setPDrizzles((prev) => prev.slice(0, sz.drizzles));
  }
  function togglePancakeTopping(name) {
    const sz = pancakeSizeFor(pSize);
    setPToppings((prev) => {
      if (prev.includes(name)) return prev.filter((x) => x !== name);
      return prev.length >= pancakeToppingCap(sz) ? prev : [...prev, name];
    });
  }
  function togglePancakeDrizzle(name) {
    const sz = pancakeSizeFor(pSize);
    setPDrizzles((prev) => {
      if (prev.includes(name)) return prev.filter((x) => x !== name);
      return prev.length >= sz.drizzles ? prev : [...prev, name];
    });
  }

  function removeCartItem(index) {
    setCart((prev) => prev.filter((_, i) => i !== index));
  }

  function editCartItem(index) {
    const item = cart[index];
    if (isPancakeItem(item)) {
      setMode(isKittyItem(item) ? 'kitty' : 'pancakes');
      setPSize(item.size);
      setPToppings(item.toppings);
      setPDrizzles(item.syrups);
      setPIce(!!item.iceCream);
      setPQty(item.qty);
      setCart((prev) => prev.filter((_, i) => i !== index));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setMode('cups');
    setBase(item.base);
    setCupSize(item.cupSize);
    setToppings(item.toppings);
    setSyrups(item.syrups);
    setQty(item.qty);
    setIncludeRim(item.includeRim);
    setCart((prev) => prev.filter((_, i) => i !== index));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const standardChecked = useMemo(
    () => toppings.filter((tp) => !TOPPINGS.find((x) => x.name === tp)?.alwaysExtra).length,
    [toppings]
  );

  // Walnut allergy notice: fires whenever Ferrero Rocher is selected, and
  // again if the cup size changes while it's still selected.
  useEffect(() => {
    if (base === 'ferrero') {
      setShowWalnutAlert(true);
    }
  }, [base, cupSize]);

  // Rim notice: Banana Pudding and Gansito cups come with a flavored rim
  // around the top (like a michelada) — separate, non-allergy heads-up
  // that also lets the customer opt out of the rim. Defaults to "yes" and
  // re-prompts if the cup size changes while the flavor is still selected.
  useEffect(() => {
    if (base === 'bananapudding' || base === 'gansito') {
      setIncludeRim(true);
      setShowRimAlert(true);
    }
  }, [base, cupSize]);

  function toggleTopping(tp) {
    setToppings((prev) => (prev.includes(tp) ? prev.filter((x) => x !== tp) : [...prev, tp]));
  }
  // "Always extra" toppings (Cheesecake, Ice Cream) use +/- instead of a
  // plain toggle, so more than one unit can be requested — each unit is
  // just another entry of that name in the array (see toppingsCost).
  function addToppingUnit(tp) {
    setToppings((prev) => (prev.filter((x) => x === tp).length >= MAX_EXTRA_TOPPING_QTY ? prev : [...prev, tp]));
  }
  function removeToppingUnit(tp) {
    setToppings((prev) => {
      const idx = prev.indexOf(tp);
      if (idx === -1) return prev;
      const next = [...prev];
      next.splice(idx, 1);
      return next;
    });
  }
  function toggleSyrup(s) {
    setSyrups((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  }

  async function applyPromoCode() {
    const code = promoInput.trim();
    if (!code) return;
    if (cupOnlyItems.length === 0) {
      setPromoError(t.promoCupsOnly);
      return;
    }
    setPromoChecking(true);
    setPromoError('');
    try {
      const res = await fetch('/api/promo/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          // Promo codes apply to the cups only.
          items: cupOnlyItems.map((item) => ({
            base: BASES.find((b) => b.id === item.base).name,
            cup_size: `${item.cupSize} oz`,
            toppings: item.toppings,
            qty: item.qty,
          })),
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (body.valid) {
        setAppliedPromo({
          code: body.code,
          discount_type: body.discount_type,
          discount_amount: body.discount_amount,
          discountValue: body.discount_value,
          subtotalAtApply: body.subtotal,
        });
        setPromoInput('');
      } else {
        setAppliedPromo(null);
        setPromoError(body.message || t.genericError);
      }
    } catch (e) {
      setPromoError(t.genericError);
    } finally {
      setPromoChecking(false);
    }
  }

  function removePromoCode() {
    setAppliedPromo(null);
    setPromoError('');
  }

  // Browsers only allow audio to play when it's triggered directly by a
  // user gesture (a tap), not on page load or after an `await` — Safari on
  // iPhone enforces this strictly. So this has to be called synchronously,
  // as the very first thing placeOrder does, while we're still inside the
  // click's own call stack. A blocked or missing sound should never stop
  // the order from going through, hence the try/catch and the swallowed
  // play() rejection.
  function playOrderChime() {
    try {
      if (typeof Audio === 'undefined') return;
      const chime = new Audio('/order-chime.mp3');
      chime.volume = 0.6;
      chime.play().catch(() => {});
    } catch (e) {
      // ignore
    }
  }

  async function placeOrder() {
    if (isPreview) {
      setErrorMsg('Preview only — orders can\'t be placed from here.');
      return;
    }
    playOrderChime();
    setSubmitting(true);
    setErrorMsg('');
    try {
      const finalItems = previewItems;
      const firstItem = finalItems[0];
      const firstIsPancake = isPancakeItem(firstItem);
      const firstItemBase = firstIsPancake ? null : BASES.find((b) => b.id === firstItem.base);
      const cartGrandTotal = finalItems.reduce((sum, item) => sum + cartItemCost(item), 0);
      const totalCups = finalItems.reduce((sum, item) => sum + item.qty, 0);
      const appliedDiscount = discountValue;
      const finalOrderTotal = Math.max(0, cartGrandTotal - appliedDiscount);
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          // Full multi-cup order — the real source of truth.
          items: finalItems.map((item) => (isPancakeItem(item)
            ? {
                kind: 'pancakes',
                base: isKittyItem(item) ? KITTY_BASE_NAME : PANCAKE_BASE_NAME,
                pancake_size: item.size,
                cup_size: `${pancakePieces(item.size)} pcs`,
                toppings: item.toppings,
                syrups: item.syrups,
                ice_cream: !!item.iceCream,
                qty: item.qty,
                include_rim: true,
              }
            : {
                base: BASES.find((b) => b.id === item.base).name,
                cup_size: `${item.cupSize} oz`,
                toppings: item.toppings,
                syrups: item.syrups,
                qty: item.qty,
                include_rim: item.includeRim,
              })),
          // Summary fields kept for backward compatibility with anything
          // that only reads a single cup (admin quick-view, SMS, etc.) —
          // first cup's details, with qty as the total cup count.
          base: firstIsPancake ? (isKittyItem(firstItem) ? KITTY_BASE_NAME : PANCAKE_BASE_NAME) : firstItemBase.name,
          cup_size: firstIsPancake ? `${pancakePieces(firstItem.size)} pcs` : `${firstItem.cupSize} oz`,
          toppings: firstItem.toppings,
          syrups: firstItem.syrups,
          qty: totalCups,
          pickup_date: pickupDate,
          pickup_time: pickup,
          customer_name: name,
          customer_phone: phone,
          notes,
          total: finalOrderTotal,
          promo_code: appliedPromo ? appliedPromo.code : null,
          discount_amount: appliedDiscount,
          include_rim: firstIsPancake ? true : firstItem.includeRim,
          payment_method: paymentMethod,
          payment_confirmed: paymentConfirmed,
          language: lang,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        if (body.error === 'closed') {
          setShopStatus({ is_open: false, closed_message: body.message });
        } else if (body.error === 'slot_full') {
          setErrorMsg(body.message || t.genericError);
          fetch(`/api/slots?date=${pickupDate}`).then((r) => r.json()).then((j) => setSlotCounts(j.counts || {})).catch(() => {});
        } else if (body.error === 'sold_out') {
          setErrorMsg(body.message || t.genericError);
          fetch('/api/settings').then((r) => r.json()).then((j) => setShopStatus(j.settings)).catch(() => {});
        } else if (body.error === 'time_passed') {
          setErrorMsg(body.message || t.genericError);
          setNowTick((n) => n + 1); // forces availableTimes to recompute and drop the stale slot
        } else if (body.error === 'promo_invalid') {
          setErrorMsg(body.message || t.genericError);
          setAppliedPromo(null);
        } else if (body.error === 'deal_changed') {
          // The free-cup deal was switched on or off while they were
          // checking out — pull fresh settings so the total updates.
          setErrorMsg(body.message || t.genericError);
          fetch('/api/settings').then((r) => r.json()).then((j) => setShopStatus(j.settings)).catch(() => {});
        } else if (body.error === 'invalid_item') {
          setErrorMsg(body.message || t.genericError);
        } else if (body.error === 'phone_required') {
          setErrorMsg(body.message || t.phoneRequiredError);
        } else {
          setErrorMsg(t.genericError);
        }
        return;
      }
      const body = await res.json().catch(() => ({}));
      setConfirmedOrderNumber(body.order?.order_number ?? null);
      setConfirmedOrderId(body.order?.id ?? null);
      // Remember this order on this phone so the Reviews page knows the
      // customer has ordered and may leave a review.
      try {
        if (body.order?.id) {
          const prev = JSON.parse(window.localStorage.getItem('fresasOrderIds') || '[]');
          const ids = [body.order.id, ...prev.filter((x) => x !== body.order.id)].slice(0, 20);
          window.localStorage.setItem('fresasOrderIds', JSON.stringify(ids));
        }
      } catch (e) {
        // localStorage unavailable — the customer just won't be able to review from this browser
      }
      setConfirmedTotal(finalOrderTotal);
      setConfirmedPaymentMethod(paymentMethod);
      // Reset every field, not just the cart — otherwise the auto-save
      // draft effect (which watches these fields) notices the cart just
      // changed and immediately writes a fresh draft right back using
      // whatever was still sitting in the form, undoing the clear below.
      setCart([]);
      setCupSize('12');
      setBase('regular');
      setToppings([]);
      setSyrups([]);
      setQty(1);
      setMode('cups');
      setPSize(20);
      setPToppings([]);
      setPDrizzles([]);
      setPIce(false);
      setPQty(1);
      setIncludeRim(true);
      setName('');
      setPhone('');
      setNotes('');
      setPaymentMethod('zelle');
      setPaymentConfirmed(false);
      setAppliedPromo(null);
      setPromoInput('');
      setPromoError('');
      try { window.localStorage.removeItem('fresasOrderDraft'); } catch (e) {}
      setSubmitted(true);
    } catch (e) {
      setErrorMsg(t.genericError);
    } finally {
      setSubmitting(false);
    }
  }

  const LangToggle = (
    <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 14 }}>
      <button
        type="button"
        onClick={() => changeLang('en')}
        className="btn-secondary"
        style={{
          padding: '6px 16px', fontSize: '0.82rem',
          background: lang === 'en' ? 'rgba(255,255,255,0.25)' : 'transparent',
          borderColor: 'rgba(255,255,255,0.5)',
        }}
      >
        English
      </button>
      <button
        type="button"
        onClick={() => changeLang('es')}
        className="btn-secondary"
        style={{
          padding: '6px 16px', fontSize: '0.82rem',
          background: lang === 'es' ? 'rgba(255,255,255,0.25)' : 'transparent',
          borderColor: 'rgba(255,255,255,0.5)',
        }}
      >
        Español
      </button>
    </div>
  );

  if (shopStatus && shopStatus.is_open === false && previewMode !== 'form') {
    const reopensDate = shopStatus.reopens_at ? new Date(shopStatus.reopens_at) : null;
    const reopensLabel = reopensDate
      ? reopensDate.toLocaleString(lang === 'es' ? 'es-US' : 'en-US', {
          weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
        })
      : null;
    return (
      <div className="wrap fresh-look" style={{ textAlign: 'center', paddingTop: 80 }}>
        <Seo title={t.seoTitle} description={t.seoDesc} path="/order" lang={lang} />
        <Head>
          <link rel="manifest" href="/manifest-order.json" />
          <link rel="apple-touch-icon" href="/icon-192.png" />
          <meta name="apple-mobile-web-app-title" content="Fresas Order" />
          <meta name="apple-mobile-web-app-capable" content="yes" />
          <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
          <meta name="theme-color" content="#7C1B2C" />
        </Head>
        <h1 style={{ color: 'var(--maroon)' }}>🍓 {t.closedTitle}</h1>
        <p>{shopStatus.closed_message || t.closedDefault}</p>
        {reopensLabel && (
          <p style={{ color: 'var(--maroon)', fontWeight: 700 }}>{t.closedReopensAt(reopensLabel)}</p>
        )}
        {!isPreview && <MobileTabBar lang={lang} />}
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="wrap fresh-look" style={{ textAlign: 'center', paddingTop: 48 }}>
        <Head>
          <title>{t.orderSent} — Fresas con Crema</title>
          <link rel="manifest" href="/manifest-order.json" />
          <link rel="apple-touch-icon" href="/icon-192.png" />
          <meta name="apple-mobile-web-app-title" content="Fresas Order" />
          <meta name="apple-mobile-web-app-capable" content="yes" />
          <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
          <meta name="theme-color" content="#7C1B2C" />
        </Head>
        <div className="ok-circle" aria-hidden="true">🍓</div>
        <h1 style={{ color: 'var(--maroon)', margin: '0 0 14px' }}>{t.orderSent}</h1>
        <div className="ok-ticket">
        {confirmedOrderNumber && (
          <p style={{ color: 'var(--maroon)', fontWeight: 800, fontSize: '1.15rem', margin: '4px 0 10px' }}>
            {t.orderNumberLabel(confirmedOrderNumber, name)}
          </p>
        )}
        <p>{t.orderSentBody(pickup)}</p>
        <p style={{ color: 'var(--ink-soft)', fontWeight: 700 }}>
          {formatDateKey(pickupDate, lang)}
        </p>
        <p style={{ color: 'var(--ink-soft)', fontWeight: 700, marginBottom: 6 }}>
          {t.pickupLocation}
        </p>
        <a
          className="pickup-map"
          href={pickupMapsUrl(appleDevice)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span className="pickup-map-pin" aria-hidden="true">📍</span>
          <span className="pickup-map-text">
            <strong>{PICKUP_ADDRESS.split(',')[0]}</strong>
            <small>{PICKUP_ADDRESS.split(',').slice(1).join(',').trim()}</small>
          </span>
          <span className="pickup-map-badge">{t.openInMaps(appleDevice)}</span>
        </a>
        <p style={{ color: 'var(--ink-soft)', fontSize: '0.9rem' }}>
          {confirmedPaymentMethod === 'zelle' ? keepPhoneTogether(t.zelleFollowUp(confirmedTotal.toFixed(2), ZELLE_PHONE), ZELLE_PHONE) : t.cashFollowUp(confirmedTotal.toFixed(2))}
        </p>
        </div>
        <ArrivalPanel orderId={confirmedOrderId} pickupTime={pickup} lang={lang} showHere />
        {!contactDone && !contactCardHidden() && (
          <div className="notify-card contact-card">
            <img className="contact-logo" src="/fresas-logo-contact.jpg" alt="Fresas con Crema" width="64" height="64" />
            <div className="notify-content">
              <div className="notify-title">{t.contactTitle}</div>
              <div className="notify-body">{t.contactBody}</div>
              <div className="notify-actions">
                <a
                  className="notify-btn-primary contact-btn"
                  href={CONTACT_FILE}
                  {...(isAppleDevice() ? {} : { download: 'Fresas-con-Crema.vcf' })}
                  onClick={() => {
                    rememberContactCard(true);
                    setTimeout(() => setContactDone(true), 400);
                  }}
                >
                  {t.contactBtn}
                </a>
                <button
                  type="button"
                  className="notify-btn-ghost"
                  onClick={() => {
                    rememberContactCard(false);
                    setContactDone(true);
                  }}
                >
                  {t.contactNotNow}
                </button>
              </div>
            </div>
          </div>
        )}
        {(!notifyResponded || notifyError) && (
          <div className="notify-card">
            <div className="notify-icon">🔔</div>
            <div className="notify-content">
              <div className="notify-title">{notifyNeedsHomeScreen ? t.notifyIosTitle : t.notifyTitle}</div>
              <div className="notify-body">{notifyNeedsHomeScreen ? t.notifyIosBody : t.notifyBody}</div>
              {notifyError && <div className="notify-error">{notifyError}</div>}
              <div className="notify-actions">
                {!notifyNeedsHomeScreen && (
                  <button type="button" className="notify-btn-primary" onClick={enableCustomerPush} disabled={!oneSignalReady}>
                    {oneSignalReady ? t.notifyBtn : t.notifyLoading}
                  </button>
                )}
                <button type="button" className="notify-btn-ghost" onClick={markNotifyResponded}>
                  {notifyNeedsHomeScreen ? t.notifyGotIt : t.notifyNoThanks}
                </button>
              </div>
            </div>
          </div>
        )}
        {redirectSeconds !== null && (
          <p style={{ color: 'var(--ink-soft)', fontSize: '0.78rem', marginTop: 20 }}>
            {t.autoReturn(redirectSeconds)}
          </p>
        )}
        <MobileTabBar lang={lang} />
      </div>
    );
  }

  return (
    <div className="fresh-look">
      <Seo title={t.seoTitle} description={t.seoDesc} path="/order" lang={lang} />
      <Head>
        <link rel="manifest" href="/manifest-order.json" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
        <meta name="apple-mobile-web-app-title" content="Fresas Order" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="theme-color" content="#7C1B2C" />
      </Head>
      {ONESIGNAL_APP_ID && (
        <Script
          src="https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js"
          strategy="afterInteractive"
          // onReady (not onLoad): onLoad only fires the first time the script
          // is added to the page, so coming back to this page by tapping a link
          // (Admin -> Reviews -> back) never marked notifications ready and the
          // "Enable push notifications" button reappeared. onReady fires on
          // every visit; the init-once guard keeps OneSignal from being set up twice.
          onReady={() => {
            window.OneSignalDeferred = window.OneSignalDeferred || [];
            window.OneSignalDeferred.push(async (OneSignal) => {
              try {
                if (!window.__fresasOneSignalInit) window.__fresasOneSignalInit = OneSignal.init({ appId: ONESIGNAL_APP_ID });
                await window.__fresasOneSignalInit;
                window.OneSignal = OneSignal;
                setOneSignalReady(true);
                if (OneSignal.Notifications.permission) setNotifyEnabled(true);
              } catch (e) {
                console.error('OneSignal init failed', e);
              }
            });
          }}
        />
      )}
      <div className="hero order-head">
        <div className="order-head-top">
          <Link href="/" className="order-home-btn">🏠 {lang === 'es' ? 'Inicio' : 'Home'}</Link>
          <h1>{t.placeAnOrder}</h1>
          <button type="button" className="order-cart" onClick={() => { setConfirmReset(false); setShowCart(true); }} aria-label={t.cartTitle}>
            <svg width="28" height="28" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="#F5C451" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="9" cy="20" r="1.4" fill="#F5C451" />
              <circle cx="18" cy="20" r="1.4" fill="#F5C451" />
              <path d="M2 3h3l2.6 12.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.1L21 7H6.2" />
            </svg>
            {cart.length > 0 && <b>{cart.length}</b>}
          </button>
        </div>
        {LangToggle}
        {(pancakesEnabled || kittyEnabled) && (
          <div className="seg" role="tablist">
            {[['cups', t.tabCups], ...(pancakesEnabled ? [['pancakes', t.tabPancakes]] : []), ...(kittyEnabled ? [['kitty', t.tabKitty]] : [])].map(([key, label]) => {
              const [emoji, ...rest] = label.split(' ');
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={mode === key}
                  className={`seg-btn${mode === key ? ' on' : ''}`}
                  onClick={() => selectTab(key)}
                >
                  {key === 'kitty'
                    ? <img className="tab-ico tab-ico-kitty anim-bounce" src="/hello-kitty.png" alt="" aria-hidden="true" />
                    : <span className={`tab-ico ${key === 'pancakes' ? 'anim-flip' : 'anim-bounce'}`} aria-hidden="true">{emoji}</span>}
                  {rest.join(' ')}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {!isPreview && <AddToHomeBanner lang={lang} storageKey="fresasA2HSSeen" />}

      {previewMode === 'form' && shopStatus && shopStatus.is_open === false && (
        <div className="preview-note">👁 Preview: your shop is closed, so customers see the closed screen, not this form.</div>
      )}

      <div className="wrap">
        <div className="steps" aria-hidden="true">
          <i className="on" />
          <i className={(isPMode ? pToppings.length : toppings.length) > 0 ? 'on' : ''} />
          <i className={name.trim() && pickup ? 'on' : ''} />
        </div>
        {dealEnabled && <div className="section" style={{ paddingBottom: 0 }}>{renderDealBanner()}</div>}
        {cart.length > 0 && (
          <div className="section">
            <div className="repeat-order-box" style={{ width: '100%', boxSizing: 'border-box' }}>
              <div style={{ marginBottom: 8, fontWeight: 700 }}>{cart.some(isPancakeItem) ? t.yourItemsSoFar(cart.length) : t.yourCupsSoFar(cart.length)}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {cart.map((item, i) => {
                  const itemBase = BASES.find((b) => b.id === item.base);
                  return (
                    <div
                      key={i}
                      style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
                        padding: '8px 10px', borderRadius: 10, background: 'var(--card-bg)', border: '1px solid var(--line)',
                      }}
                    >
                      <div style={{ fontSize: '0.85rem' }}>
                        {isPancakeItem(item) ? (
                          <strong>{item.qty}x {isKittyItem(item) ? `🎀 ${t.kittyHeroTitle} · ${t.kittyName(item.size)}` : `🥞 ${t.pancakeCount(item.size)}`}</strong>
                        ) : (
                          <><strong>{item.qty}x {itemBase.name}</strong> ({item.cupSize} oz)</>
                        )}
                        {item.toppings.length ? ` · ${summarizeToppings(item.toppings, lang)}` : ''}{pancakeHasIceCream(item) ? ' · 🍦' : ''}
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                        <button type="button" className="status-btn" style={{ padding: '6px 10px', fontSize: '0.78rem' }} onClick={() => editCartItem(i)}>
                          ✏️
                        </button>
                        <button type="button" className="status-btn" style={{ padding: '6px 10px', fontSize: '0.78rem' }} onClick={() => removeCartItem(i)}>
                          {t.remove}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
        {mode === 'cups' && (
        <>
        <div className="section">
          <h2>{t.cupSize}</h2>
          <p className="hint">{t.cupSizeHint}</p>
          <div className="field">
            <select value={cupSize} onChange={(e) => setCupSize(e.target.value)}>
              <option value="12">12 oz</option>
              <option value="24">24 oz</option>
            </select>
          </div>
        </div>

        <div className="section">
          <h2>{t.pickBase}</h2>
          <p className="hint">{t.pickBaseHint}</p>
          {BASES.filter((b) => !(shopStatus?.sold_out_flavors || []).includes(b.id)).map((b) => {
            // Sold-out flavors are left off the list entirely (not greyed out).
            // Until shopStatus has loaded, we don't actually know yet
            // whether this flavor is sold out — showing a price here that
            // then flips to "Sold out today" a moment later (once the
            // fetch resolves) is exactly the flash customers were seeing.
            // A neutral pulsing placeholder in that same spot never claims
            // availability it isn't sure of.
            const isSoldOut = (shopStatus?.sold_out_flavors || []).includes(b.id);
            return (
              <label
                key={b.id}
                className={`base-card${base === b.id ? ' selected' : ''}`}
                style={isSoldOut ? { opacity: 0.5, cursor: 'not-allowed' } : {}}
              >
                <input type="radio" name="base" checked={base === b.id} disabled={isSoldOut} onChange={() => setBase(b.id)} />
                <span className="base-thumb" aria-hidden="true" style={{ background: BASE_THUMB[b.id]?.c }}>{BASE_THUMB[b.id]?.img ? <img src={BASE_THUMB[b.id].img} alt="" className="base-thumb-img" /> : BASE_THUMB[b.id]?.e}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex' }}>
                    <span className="name">{b.name}</span>
                    <span className="price" style={{ marginLeft: 'auto' }}>
                      {!settingsLoaded ? (
                        <span className="skeleton-line skeleton-line--price" />
                      ) : isSoldOut ? (
                        t.soldOut
                      ) : (
                        priceLabel(PRICES[cupSize][b.id])
                      )}
                    </span>
                  </div>
                  <div className="desc">{BASE_DESC[b.id][lang]}</div>
                </div>
              </label>
            );
          })}
        </div>

        <div className="section">
          <h2>{t.toppings}</h2>
          <p className="hint">{t.toppingsHint}</p>
          <div className="chip-grid">
            {TOPPINGS.filter((tp) => !(shopStatus?.sold_out_toppings || []).includes(tp.name)).map((tp) => {
              const isSoldOut = (shopStatus?.sold_out_toppings || []).includes(tp.name);
              const label = TOPPING_LABELS[tp.name][lang];

              // Cheesecake / Ice Cream: once at least one unit is added, the
              // chip turns into a +/- stepper in place, instead of a plain
              // checkbox — that's how a customer asks for more than one.
              if (tp.alwaysExtra) {
                const count = toppings.filter((x) => x === tp.name).length;
                if (count > 0) {
                  return (
                    <div
                      key={tp.name}
                      className="chip checked chip-stepper"
                      style={isSoldOut ? { opacity: 0.45 } : {}}
                    >
                      <span>{label}</span>
                      <div className="mini-stepper">
                        <button
                          type="button"
                          onClick={() => removeToppingUnit(tp.name)}
                          disabled={isSoldOut}
                          aria-label={t.removeOneTopping(label)}
                        >
                          −
                        </button>
                        <span>{count}</span>
                        <button
                          type="button"
                          onClick={() => addToppingUnit(tp.name)}
                          disabled={isSoldOut || count >= MAX_EXTRA_TOPPING_QTY}
                          aria-label={t.addOneTopping(label)}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                }
                return (
                  <button
                    key={tp.name}
                    type="button"
                    className="chip"
                    style={isSoldOut ? { opacity: 0.45, cursor: 'not-allowed' } : {}}
                    disabled={isSoldOut}
                    onClick={() => addToppingUnit(tp.name)}
                  >
                    <span>{label}</span>
                    {!settingsLoaded ? (
                      <span className="skeleton-line skeleton-line--badge" />
                    ) : (
                      <span className="badge">{isSoldOut ? t.soldOut : '+$1'}</span>
                    )}
                  </button>
                );
              }

              return (
                <label
                  key={tp.name}
                  className={`chip${toppings.includes(tp.name) ? ' checked' : ''}`}
                  style={isSoldOut ? { opacity: 0.45, cursor: 'not-allowed' } : {}}
                >
                  <input type="checkbox" style={{ display: 'none' }} checked={toppings.includes(tp.name)} disabled={isSoldOut} onChange={() => toggleTopping(tp.name)} />
                  <span>{label}</span>
                  {isSoldOut && <span className="badge">{t.soldOut}</span>}
                </label>
              );
            })}
          </div>
          {activeBase.freeToppings > 0 && (
            <div className="free-note">
              {t.freeNote(Math.min(standardChecked, activeBase.freeToppings), activeBase.freeToppings)}
            </div>
          )}
        </div>

        {SYRUPS.some((x) => !(shopStatus?.sold_out_syrups || []).includes(x)) && (
        <div className="section">
          <h2>{t.syrup}</h2>
          <p className="hint">{t.syrupHint}</p>
          <div className="chip-grid">
            {SYRUPS.filter((s) => !(shopStatus?.sold_out_syrups || []).includes(s)).map((s) => {
              const isSoldOut = (shopStatus?.sold_out_syrups || []).includes(s);
              return (
                <label
                  key={s}
                  className={`chip${syrups.includes(s) ? ' checked' : ''}`}
                  style={isSoldOut ? { opacity: 0.45, cursor: 'not-allowed' } : {}}
                >
                  <input type="checkbox" style={{ display: 'none' }} checked={syrups.includes(s)} disabled={isSoldOut} onChange={() => toggleSyrup(s)} />
                  <span>{SYRUP_LABELS[s][lang]}</span>
                  {isSoldOut && <span className="badge">{t.soldOut}</span>}
                </label>
              );
            })}
          </div>
        </div>
        )}

        <div className="section">
          <h2>{t.howMany}</h2>
          <div className="stepper">
            <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
            <span>{qty}</span>
            <button type="button" onClick={() => setQty((q) => Math.min(20, q + 1))}>+</button>
          </div>
        </div>
        </>
        )}

        {isPMode && (
        <>
        {mode === 'kitty' && (
          <div className="kitty-stage" aria-hidden="true">
            <img className="kitty-hero" src="/hello-kitty.png" alt="" />
            <span className="kitty-sp kitty-sp1">🎀</span>
            <span className="kitty-sp kitty-sp2">✨</span>
            <span className="kitty-sp kitty-sp3">🍓</span>
          </div>
        )}
        <div className="section">
          <h2>{mode === 'kitty' ? t.kittySizeTitle : t.pancakeSizeTitle}</h2>
          <p className="hint">{mode === 'kitty' ? t.kittySizeHint : t.pancakeSizeHint}</p>
          {(mode === 'kitty' ? KITTY_SIZES : PANCAKE_SIZES).map((sz) => (
            <label key={sz.count} className={`base-card${pSize === sz.count ? ' selected' : ''}`}>
              <input type="radio" name="pancakeSize" checked={pSize === sz.count} onChange={() => changePancakeSize(sz.count)} />
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex' }}>
                  <span className="name">{mode === 'kitty' ? `🎀 ${t.kittyName(sz.count)}` : `🥞 ${t.pancakeCount(sz.count)}`}</span>
                  <span className="price" style={{ marginLeft: 'auto' }}>
                    {!settingsLoaded ? <span className="skeleton-line skeleton-line--price" /> : `$${sz.price.toFixed(2)}`}
                  </span>
                </div>
                <div className="desc">{mode === 'kitty' && sz.count === KITTY_COUNT ? t.kittyPlateDesc : `${mode === 'kitty' && t.kittyDesc(sz.count) ? `${t.kittyDesc(sz.count)} · ` : ''}${t.pancakeIncludes(sz.toppings, sz.drizzles)}`}</div>
              </div>
            </label>
          ))}
        </div>

        <div className="section">
          <h2>{t.toppings}</h2>
          <p className="hint">{pancakeExtrasEnabled ? t.pancakeToppingsHintExtra(pancakeSizeFor(pSize).toppings, PANCAKE_MAX_EXTRA_TOPPINGS, PANCAKE_EXTRA_TOPPING_PRICE) : t.pancakeToppingsHint(pancakeSizeFor(pSize).toppings)}</p>
          <div className="chip-grid">
            {PANCAKE_TOPPINGS.filter((name) => !(shopStatus?.sold_out_toppings || []).includes(name)).map((name) => {
              const isSoldOut = (shopStatus?.sold_out_toppings || []).includes(name);
              const selected = pToppings.includes(name);
              const atLimit = !selected && pToppings.length >= pancakeToppingCap(pancakeSizeFor(pSize));
              const willCost = pancakeExtrasEnabled && !selected && !atLimit && pToppings.length >= pancakeSizeFor(pSize).toppings;
              const disabled = isSoldOut || atLimit;
              return (
                <label
                  key={name}
                  className={`chip${selected ? ' checked' : ''}`}
                  style={disabled ? { opacity: 0.45, cursor: 'not-allowed' } : {}}
                >
                  <input type="checkbox" style={{ display: 'none' }} checked={selected} disabled={disabled} onChange={() => togglePancakeTopping(name)} />
                  <span>{TOPPING_LABELS[name][lang]}</span>
                  {willCost && !isSoldOut && <span className="badge">+${PANCAKE_EXTRA_TOPPING_PRICE.toFixed(0)}</span>}
                  {isSoldOut && <span className="badge">{t.soldOut}</span>}
                </label>
              );
            })}
          </div>
          <div className="free-note">{t.pancakeToppingsChosen(Math.min(pToppings.length, pancakeSizeFor(pSize).toppings), pancakeSizeFor(pSize).toppings)}</div>
          {pancakeExtrasEnabled && pToppings.length > pancakeSizeFor(pSize).toppings && (
            <div className="free-note">{t.pancakeExtraLine(pToppings.length - pancakeSizeFor(pSize).toppings, (pToppings.length - pancakeSizeFor(pSize).toppings) * PANCAKE_EXTRA_TOPPING_PRICE)}</div>
          )}
        </div>

        {SYRUPS.some((x) => !(shopStatus?.sold_out_syrups || []).includes(x)) && (
        <div className="section">
          <h2>{t.pancakeDrizzleTitle}</h2>
          <p className="hint">{t.pancakeDrizzleHint(pancakeSizeFor(pSize).drizzles)}</p>
          <div className="chip-grid">
            {SYRUPS.filter((name) => !(shopStatus?.sold_out_syrups || []).includes(name)).map((name) => {
              const isSoldOut = (shopStatus?.sold_out_syrups || []).includes(name);
              const selected = pDrizzles.includes(name);
              const atLimit = !selected && pDrizzles.length >= pancakeSizeFor(pSize).drizzles;
              const disabled = isSoldOut || atLimit;
              return (
                <label
                  key={name}
                  className={`chip${selected ? ' checked' : ''}`}
                  style={disabled ? { opacity: 0.45, cursor: 'not-allowed' } : {}}
                >
                  <input type="checkbox" style={{ display: 'none' }} checked={selected} disabled={disabled} onChange={() => togglePancakeDrizzle(name)} />
                  <span>{SYRUP_LABELS[name][lang]}</span>
                  {isSoldOut && <span className="badge">{t.soldOut}</span>}
                </label>
              );
            })}
          </div>
          <div className="free-note">{t.pancakeDrizzlesChosen(pDrizzles.length, pancakeSizeFor(pSize).drizzles)}</div>
        </div>
        )}

        {!(shopStatus?.sold_out_toppings || []).includes('Ice Cream') && (
        <div className="section">
          <h2>{t.iceCreamTitle}</h2>
          <div className="chip-grid">
            {(() => {
              const iceSoldOut = false;
              return (
                <label className={`chip${pIce ? ' checked' : ''}`} style={iceSoldOut ? { opacity: 0.45, cursor: 'not-allowed' } : {}}>
                  <input type="checkbox" style={{ display: 'none' }} checked={pIce} disabled={iceSoldOut} onChange={() => setPIce((v) => !v)} />
                  <span>{t.iceCreamLabel(PANCAKE_ICE_CREAM_PRICE)}</span>
                  {iceSoldOut && <span className="badge">{t.soldOut}</span>}
                </label>
              );
            })()}
          </div>
        </div>
        )}

        <div className="section">
          <h2>{t.howManyPacks}</h2>
          <div className="stepper">
            <button type="button" onClick={() => setPQty((q) => Math.max(1, q - 1))}>−</button>
            <span>{pQty}</span>
            <button type="button" onClick={() => setPQty((q) => Math.min(20, q + 1))}>+</button>
          </div>
          <p className="hint" style={{ marginTop: 12, marginBottom: 0 }}>🥞 {t.pancakeFreshNote}</p>
        </div>
        </>
        )}

        <div className="section">
          <h2>{t.pickupDateLabel}</h2>
          <p className="hint">{t.pickupDateHint}</p>
          <div className="field">
            <input
              type="date"
              value={pickupDate}
              min={todayDateKey()}
              max={maxPreorderDateKey()}
              onChange={(e) => {
                // A new day starts at that day's earliest time, not the time picked for the old day.
                setPickupDate(e.target.value);
                setPickup('');
              }}
            />
          </div>
        </div>

        {shopStatus?.catering_days?.length > 0 && (
          <div className="section">
            <div className="order-card" style={{ background: 'var(--pink-pale)' }}>
              <h2 style={{ marginBottom: 6 }}>{t.cateringTitle}</h2>
              <p style={{ margin: 0, fontWeight: 700 }}>
                {t.cateringAvailable(formatWeekdaysList(shopStatus.catering_days, lang))}
              </p>
              {shopStatus.catering_info && (
                <p style={{ margin: '8px 0 0', color: 'var(--ink-soft)', fontSize: '0.92rem' }}>
                  {shopStatus.catering_info}
                </p>
              )}
            </div>
          </div>
        )}

        <div className="section">
          <h2>{t.pickupTime}</h2>
          {(() => {
            const dayTimes = buildPickupTimes(pickupDate, shopStatus);
            return dayTimes.length > 0 ? (
              <p className="hint">{t.pickupHint(formatDateKey(pickupDate, lang), dayTimes[0], dayTimes[dayTimes.length - 1])}</p>
            ) : null;
          })()}
          {availableTimes.length === 0 ? (
            <p className="free-note">
              {buildPickupTimes(pickupDate, shopStatus).length === 0 ? t.closedThatDay : t.noTimesToday}
            </p>
          ) : (
            <div className="field">
              <select
                value={pickup}
                onChange={(e) => setPickup(e.target.value)}
                onFocus={() => setNowTick((n) => n + 1)}
              >
                {availableTimes.map((tm) => {
                  const isFull = (slotCounts[tm] || 0) >= slotLimit;
                  return (
                    <option key={tm} value={tm} disabled={isFull}>
                      {tm}{isFull ? t.fullSuffix : ''}
                    </option>
                  );
                })}
              </select>
            </div>
          )}
        </div>

        <div className="section">
          <h2>{t.yourInfo}</h2>
          <div className="field">
            <label>{t.name}</label>
            <input type="text" value={name} onChange={(e) => setName(capitalizeFirst(e.target.value))} placeholder={t.namePlaceholder} />
          </div>
          <div className="field">
            <label>{t.phone}{shopStatus?.require_phone ? ' *' : ''}</label>
            <input type="tel" value={phone} onChange={(e) => { setPhone(formatPhoneInput(e.target.value)); setRepeatDismissed(false); }} placeholder={shopStatus?.require_phone ? t.phonePlaceholderRequired : t.phonePlaceholder} />
            <p style={{ margin: '6px 0 0', fontSize: '0.78rem', color: 'var(--ink-soft)' }}>{shopStatus?.require_phone ? t.phoneHintRequired : t.phoneHint}</p>
            <p style={{ margin: '4px 0 0', fontSize: '0.76rem', color: 'var(--ink-soft)' }}>{t.phonePolicyLinks('/privacy', '/terms')}</p>
          </div>
          {showRepeatPrompt && pastOrders.length > 0 && (
            <div className="repeat-order-box" style={{ width: '100%', boxSizing: 'border-box', marginBottom: 14 }}>
              <div style={{ marginBottom: 8 }}>{t.repeatTitle}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 220, overflowY: 'auto' }}>
                {pastOrders.map((o, i) => (
                  <div
                    key={i}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
                      padding: '8px 10px', borderRadius: 10, background: 'var(--card-bg)', border: '1px solid var(--line)',
                    }}
                  >
                    <div style={{ fontSize: '0.85rem' }}>
                      <strong>{o.base}</strong>{o.cup_size ? ` (${o.cup_size})` : ''}
                      {o.toppings?.length ? ` · ${summarizeToppings(o.toppings, lang)}` : ''}
                    </div>
                    <button type="button" className="btn-primary" style={{ padding: '6px 12px', fontSize: '0.8rem', flexShrink: 0 }} onClick={() => useLastOrder(o)}>
                      {t.repeatUse}
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="status-btn"
                style={{ padding: '8px 14px', fontSize: '0.85rem', marginTop: 10 }}
                onClick={() => { setShowRepeatPrompt(false); setRepeatDismissed(true); }}
              >
                {t.repeatDismiss}
              </button>
            </div>
          )}
          <div className="field">
            <label>{t.notes}</label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t.notesPlaceholder} />
          </div>
        </div>

        <div style={{ textAlign: 'center', padding: '14px 0 20px' }}>
          <p style={{ color: 'var(--ink-soft)', fontSize: '0.85rem', margin: '0 0 10px' }}>{t.questions}</p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 22 }}>
            <a
              href="tel:+19097252384"
              aria-label="Call or text (909) 725-2384"
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, color: 'var(--maroon)', textDecoration: 'none' }}
            >
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path
                  d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.2.2 2.4.6 3.6.1.4 0 .8-.2 1L6.6 10.8z"
                  fill="currentColor"
                />
              </svg>
              <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>(909) 725-2384</span>
            </a>
            <a
              href="https://instagram.com/lovelyfresitas_"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="@lovelyfresitas_ on Instagram"
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, color: 'var(--maroon)', textDecoration: 'none' }}
            >
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" stroke="currentColor" strokeWidth="1.8" />
                <circle cx="12" cy="12" r="4.3" stroke="currentColor" strokeWidth="1.8" />
                <circle cx="17.2" cy="6.8" r="1.15" fill="currentColor" />
              </svg>
              <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>@lovelyfresitas_</span>
            </a>
          </div>
        </div>
      </div>

      <div className="sticky-bar">
        <div>
          <div className="total-label">{t.total}</div>
          <div className="total-amt">${finalTotal.toFixed(2)}</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn-outline-dark" onClick={isPMode ? addCurrentPancakesToCart : addCurrentCupToCart} style={{ padding: '13px 16px', fontSize: '0.85rem' }}>
            {isPMode ? t.addAnotherPancakes : t.addAnotherCup}
          </button>
          <button className="btn-primary" onClick={() => setShowSheet(true)} disabled={!name.trim() || !pickup || (shopStatus?.require_phone && !phone.trim())}>
            {t.reviewOrder}
          </button>
        </div>
      </div>

      {!isPreview && <MobileTabBar lang={lang} />}

      <div className={`overlay center-modal-high${showCart ? ' open' : ''}`} onClick={(e) => e.target === e.currentTarget && setShowCart(false)}>
        <div className="sheet center-card cart-peek">
          {confirmReset ? (
            <>
              <h3>{t.startOverQ}</h3>
              <p className="cart-peek-note">{t.startOverBody}</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <button className="btn-primary" onClick={resetOrder}>{t.startOverYes}</button>
                <button className="btn-outline" onClick={() => setConfirmReset(false)}>{t.startOverKeep}</button>
              </div>
            </>
          ) : (
            <>
              <h3>🛒 {t.cartTitle}</h3>
              {previewItems.length > 0 ? (
                <>
                  {previewItems.map((item, i) => {
                    const ib = BASES.find((b) => b.id === item.base);
                    return (
                      <div className="cart-peek-row" key={i}>
                        <span>
                          {isPancakeItem(item)
                            ? (isKittyItem(item) ? `🎀 ${t.kittyHeroTitle} × ${item.qty} · ${t.kittyName(item.size)}` : `🥞 ${t.pancakeHeroTitle} × ${item.qty} · ${t.pancakeCount(item.size)}`)
                            : `🍓 ${ib ? ib.name : ''} × ${item.qty} · ${item.cupSize} oz`}
                        </span>
                        <strong>${cartItemCost(item).toFixed(2)}</strong>
                      </div>
                    );
                  })}
                  <div className="cart-peek-row cart-peek-total"><span>{t.cartTotal}</span><strong>${orderTotal.toFixed(2)}</strong></div>
                </>
              ) : (
                <p className="cart-peek-note">{t.cartEmpty}</p>
              )}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
                <button className="btn-outline" onClick={() => setConfirmReset(true)}>↺ {t.startOver}</button>
              </div>
              <button className="cart-peek-close" onClick={() => setShowCart(false)}>{t.cartClose}</button>
            </>
          )}
        </div>
      </div>
      {freshToast && <div className="fresh-toast" role="status">{t.freshStart}</div>}

      <div className={`overlay center-modal-high${showSheet ? ' open' : ''}`} onClick={(e) => e.target === e.currentTarget && setShowSheet(false)}>
        <div className="sheet sheet-centered">
          <div className="rev-hero">
            <h3 className="rev-hero-label">{t.pickup} · {formatDateKey(pickupDate, lang)}</h3>
            <div className="rev-hero-time">{pickup}</div>
            <div className="rev-hero-who">
              <span>{t.name}: {name || '—'}</span>
              <a
                className="rev-hero-map"
                href={pickupMapsUrl(appleDevice)}
                target="_blank"
                rel="noopener noreferrer"
              >
                📍 {PICKUP_ADDRESS.split(',')[0]} <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>
          {dealEnabled && <div style={{ marginBottom: 6 }}>{renderDealBanner()}</div>}
          {previewItems.map((item, i) => {
            const itemBase = BASES.find((b) => b.id === item.base);
            const itemIsRim = item.base === 'bananapudding' || item.base === 'gansito';
            if (isPancakeItem(item)) {
              return (
                <div key={i} className="rev-item">
                  <div className="rev-row">
                    <em aria-hidden="true">{isKittyItem(item) ? '🎀' : '🥞'}</em>
                    <div>
                      <b>{isKittyItem(item) ? `${t.kittyHeroTitle} × ${item.qty} · ${t.kittyName(item.size)}` : `${t.pancakeHeroTitle} × ${item.qty} · ${t.pancakeCount(item.size)}`}</b>
                      <span>{t.toppings}: {item.toppings.length ? summarizeToppings(item.toppings, lang) : t.none}</span>
                    </div>
                  </div>
                  <div className="rev-row">
                    <em aria-hidden="true">🍫</em>
                    <div>
                      <b>{t.syrup}</b>
                      <span>{item.syrups.length ? item.syrups.map((s) => SYRUP_LABELS[s][lang]).join(', ') : t.none}</span>
                    </div>
                  </div>
                  {pancakeExtraCount(item) > 0 && (
                    <div className="line" style={{ borderBottom: 'none' }}>
                      <span>{t.pancakeExtraLabel} ({pancakeExtraCount(item)})</span>
                      <strong>+${(pancakeExtraCount(item) * PANCAKE_EXTRA_TOPPING_PRICE * (item.qty || 1)).toFixed(2)}</strong>
                    </div>
                  )}
                  {pancakeHasIceCream(item) && (
                    <div className="line" style={{ borderBottom: 'none' }}>
                      <span>🍦 {t.iceCreamTitle}</span>
                      <strong>+${(PANCAKE_ICE_CREAM_PRICE * (item.qty || 1)).toFixed(2)}</strong>
                    </div>
                  )}
                </div>
              );
            }
            return (
              <div key={i} className="rev-item">
                <div className="rev-row">
                  <em aria-hidden="true">🍓</em>
                  <div>
                    <b>{itemBase.name} × {item.qty} · {item.cupSize} oz</b>
                    {itemIsRim && <span>{t.rimLabel}: {item.includeRim ? t.rimYes : t.rimNo}</span>}
                    <span>{t.toppings}: {item.toppings.length ? summarizeToppings(item.toppings, lang) : t.none}</span>
                  </div>
                </div>
                <div className="rev-row">
                  <em aria-hidden="true">🍫</em>
                  <div>
                    <b>{t.syrup}</b>
                    <span>{item.syrups.length ? item.syrups.map((s) => SYRUP_LABELS[s][lang]).join(', ') : t.none}</span>
                  </div>
                </div>
              </div>
            );
          })}
          {phone && <div className="line"><span>{t.phone}</span><strong>{phone}</strong></div>}
          {notes && <div className="line"><span>{t.notes}</span><strong>{notes}</strong></div>}

          <div className="field" style={{ marginTop: 14, marginBottom: 10 }}>
            <label>{t.promoLabel}</label>
            {!appliedPromo ? (
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (promoInput.trim() && !promoChecking) applyPromoCode();
                    }
                  }}
                  placeholder={t.promoPlaceholder}
                  style={{ flex: 1 }}
                />
                <button
                  type="button"
                  className="btn-outline"
                  onClick={applyPromoCode}
                  disabled={!promoInput.trim() || promoChecking}
                  style={{ padding: '0 18px', fontSize: '0.9rem' }}
                >
                  {promoChecking ? t.promoChecking : t.promoApply}
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--pink-pale)', padding: '10px 14px', borderRadius: 12 }}>
                <span style={{ fontWeight: 800, color: 'var(--maroon)' }}>✓ {appliedPromo.code} — {t.promoAppliedNote}</span>
                <button type="button" className="status-btn" onClick={removePromoCode}>{t.promoRemove}</button>
              </div>
            )}
            {!appliedPromo && !promoError && (
              <p className="hint" style={{ marginTop: 6, marginBottom: 0 }}>{dealEnabled ? t.dealNoCombine : t.promoHint}</p>
            )}
            {hasPancakes && <p className="hint" style={{ marginTop: 6, marginBottom: 0 }}>{t.promoCupsOnly}</p>}
            {promoError && <p className="hint" style={{ color: 'var(--maroon)', marginTop: 6, marginBottom: 0 }}>{promoError}</p>}
          </div>

          {appliedPromo && (
            <>
              <div className="line"><span>{t.subtotal}</span><span>${orderTotal.toFixed(2)}</span></div>
              <div className="line"><span>{t.promoDiscountLine(appliedPromo.code)}</span><span>-${discountValue.toFixed(2)}</span></div>
            </>
          )}
          {dealDiscount > 0 && (
            <>
              <div className="line"><span>{t.subtotal}</span><span>${orderTotal.toFixed(2)}</span></div>
              <div className="line deal-line">
                <span>{t.dealLine(deal.freeCount, deal.freeCups[0] ? `${BASES.find((b) => b.id === deal.freeCups[0].baseId).name} ${deal.freeCups[0].cupSize} oz` : '')}</span>
                <span>-${dealDiscount.toFixed(2)}</span>
              </div>
            </>
          )}
          {dealDiscount > 0 && <div className="deal-saved">{t.dealSaved(dealDiscount.toFixed(2))}</div>}

          <div className="field" style={{ marginTop: 18 }}>
            <label>{t.payment}</label>
            <div className="chip-grid" style={{ marginBottom: 12 }}>
              <label className={`chip${paymentMethod === 'zelle' ? ' checked' : ''}`}>
                <input
                  type="radio"
                  name="paymentMethod"
                  style={{ display: 'none' }}
                  checked={paymentMethod === 'zelle'}
                  onChange={() => { setPaymentMethod('zelle'); setPaymentConfirmed(false); }}
                />
                <span>{t.zelle}</span>
              </label>
              <label className={`chip${paymentMethod === 'cash' ? ' checked' : ''}`}>
                <input
                  type="radio"
                  name="paymentMethod"
                  style={{ display: 'none' }}
                  checked={paymentMethod === 'cash'}
                  onChange={() => { setPaymentMethod('cash'); setPaymentConfirmed(false); }}
                />
                <span>{t.cashAtPickup}</span>
              </label>
            </div>

            {paymentMethod === 'zelle' ? (
              <>
                <p style={{ margin: '0 0 10px', fontSize: '0.9rem' }}>
                  {keepPhoneTogether(t.zelleInstructions(finalTotal.toFixed(2), ZELLE_PHONE, name || t.yourNamePlaceholder), ZELLE_PHONE)}
                </p>
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontWeight: 700, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    style={{ width: 18, height: 18, marginTop: 2, flexShrink: 0 }}
                    checked={paymentConfirmed}
                    onChange={(e) => setPaymentConfirmed(e.target.checked)}
                  />
                  <span style={{ flex: 1, minWidth: 0 }}>{keepPhoneTogether(t.zelleCheckbox(finalTotal.toFixed(2), ZELLE_PHONE), ZELLE_PHONE)}</span>
                </label>
              </>
            ) : (
              <>
                <p style={{ margin: '0 0 10px', fontSize: '0.9rem' }}>
                  {t.cashInstructions(finalTotal.toFixed(2))}
                </p>
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontWeight: 700, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    style={{ width: 18, height: 18, marginTop: 2, flexShrink: 0 }}
                    checked={paymentConfirmed}
                    onChange={(e) => setPaymentConfirmed(e.target.checked)}
                  />
                  {t.cashCheckbox(finalTotal.toFixed(2))}
                </label>
              </>
            )}
          </div>
          {errorMsg && <p className="login-box error" style={{ margin: '10px 0' }}>{errorMsg}</p>}
          <div className="rev-total"><span>{t.total}</span><span>${finalTotal.toFixed(2)}</span></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
            <button className="btn-primary" onClick={placeOrder} disabled={submitting || !paymentConfirmed || (shopStatus?.require_phone && !phone.trim())}>
              {submitting ? t.sending : paymentConfirmed ? t.placeOrder : t.confirmPaymentFirst}
            </button>
            <button className="btn-outline" onClick={() => setShowSheet(false)}>{t.keepEditing}</button>
          </div>
        </div>
      </div>
      <div className={`overlay center-modal${showFresasSoldOut ? ' open' : ''}`} onClick={(e) => e.target === e.currentTarget && setShowFresasSoldOut(false)}>
        <div className="sheet center-card" style={{ textAlign: 'center' }}>
          <h3 style={{ marginBottom: 10 }}>{t.fresasSoldOutTitle}</h3>
          <button className="btn-primary" style={{ width: '100%', marginTop: 14 }} onClick={() => setShowFresasSoldOut(false)}>
            {t.gotIt}
          </button>
        </div>
      </div>
      <div className={`overlay center-modal${showWalnutAlert ? ' open' : ''}`} onClick={(e) => e.target === e.currentTarget && setShowWalnutAlert(false)}>
        <div className="sheet center-card" style={{ textAlign: 'center' }}>
          <h3 style={{ marginBottom: 10 }}>{t.allergyTitle}</h3>
          <p style={{ fontSize: '0.96rem' }}>{t.walnutWarning.replace('⚠️ ', '')}</p>
          <button className="btn-primary" style={{ width: '100%', marginTop: 14 }} onClick={() => setShowWalnutAlert(false)}>
            {t.gotIt}
          </button>
        </div>
      </div>
      <div className={`overlay center-modal${showRimAlert ? ' open' : ''}`} onClick={(e) => e.target === e.currentTarget && setShowRimAlert(false)}>
        <div className="sheet center-card" style={{ textAlign: 'center' }}>
          <h3 style={{ marginBottom: 10 }}>{t.rimTitle}</h3>
          <p style={{ fontSize: '0.96rem', marginBottom: 4 }}>{RIM_INFO[base]?.[lang]}</p>
          <p style={{ fontSize: '0.86rem', color: 'var(--ink-soft)', marginBottom: 10 }}>{t.rimSpillWarning}</p>
          <p style={{ fontSize: '0.96rem', fontWeight: 700 }}>{t.rimPrompt}</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
            <button className="btn-primary" onClick={() => { setIncludeRim(true); setShowRimAlert(false); }}>
              {t.rimYes}
            </button>
            <button className="status-btn" onClick={() => { setIncludeRim(false); setShowRimAlert(false); }}>
              {t.rimNo}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
