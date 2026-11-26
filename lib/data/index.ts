import "server-only";
import { bundangCourses } from "./adapters/bundangCourses";
import { events } from "./adapters/events";
import { eventsEn } from "./adapters/eventsEn";
import { faq } from "./adapters/faq";
import { ilsanCourses } from "./adapters/ilsanCourses";
import { inout } from "./adapters/inout";
import { lawn } from "./adapters/lawn";
import { linked } from "./adapters/linked";
import { lostItems } from "./adapters/lostItems";
import { operations } from "./adapters/operations";
import { parkingCongestion } from "./adapters/parkingCongestion";
import { parkingLive } from "./adapters/parkingLive";
import { poolCourses } from "./adapters/poolCourses";
import { rentals } from "./adapters/rentals";
import { skatingEvents } from "./adapters/skatingEvents";
import { sportsCourses } from "./adapters/sportsCourses";
import { sportsEvents } from "./adapters/sportsEvents";

export const adapters = {
  linked,
  inout,
  parkingLive,
  parkingCongestion,
  eventsEn,
  events,
  rentals,
  operations,
  lostItems,
  faq,
  lawn,
  skatingEvents,
  sportsEvents,
  poolCourses,
  sportsCourses,
  bundangCourses,
  ilsanCourses,
};

export type AdapterKey = keyof typeof adapters;

export async function loadAll() {
  return Promise.all(Object.values(adapters).map((a) => a.load().catch(() => null)));
}
