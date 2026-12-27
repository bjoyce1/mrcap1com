/// <reference types="vite/client" />
import { BONUS_PLAY_LIVE, BONUS_RULES, JACKPOTS, METER_FULL, POWERS, WHEEL_WEDGES } from "../../../supabase/functions/_shared/legends/bonus-play";

const list = (items: readonly string[]) => `${items.slice(0, -1).join(", ")} or ${items.at(-1)}`;
const most = (kind: "xp" | "spins") => Math.max(...WHEEL_WEDGES.filter((w) => w.kind === kind).map((w) => w.amount));
/** The rules in words, for the game page, Rewards, Terms and the FAQ. Every number is the one the server plays by. */
export const BONUS_COPY = {
  freeSpins: `Three 713s anywhere win ${BONUS_RULES.freeSpins} free spins, and four or more win ${BONUS_RULES.freeSpinsMore}. They play right away, 713s and jackpots inside the round add more, and one round stops at ${BONUS_RULES.maxRound} spins.`,
  jackpots: `${JACKPOTS.map((j) => `${j.name}: ${j.spins} free spins. ${j.how}`).join(" ")} One spin pays its biggest jackpot.`,
  wheel: `Land a Double Bonus and a Triple Bonus together on a winning spin and the wheel opens. It pays up to ${most("xp")} XP or ${most("spins")} free spins, and every wedge is as likely as the next.`,
  power: `Every account spin fills the power-up meter, except while a power-up is running. At ${METER_FULL} you pick one: ${list(POWERS.map((p) => `${p.name} (${p.text[0].toLowerCase()}${p.text.slice(1)} for ${p.spins} spins)`))}.`,
  notSaved: "Free spins won on the reels play right away as part of that spin. They are never added to your balance, and they have no cash value.",
};

/** Bonus Play on this page: once the owner turns the shared switch on, and always in development so it can be reviewed.
 * Accounts only ever get what the server awards; this decides what the page shows and what guests' own tries do. */
export const bonusPlayOn = (env: { DEV?: boolean } = import.meta.env, live = BONUS_PLAY_LIVE) => live || !!env?.DEV;
