import "server-only";
import { facilities } from "./adapters/facilities";
import { nearbyFacilities } from "./adapters/nearbyFacilities";
import { publicParking } from "./adapters/publicParking";
import { realistic } from "./adapters/realistic";
import { sportsItems } from "./adapters/sportsItems";
import { inout2025 } from "./adapters/inout2025";
import { perf } from "./adapters/perf";
import { kopis } from "./adapters/kopis";
import { tennis } from "./adapters/tennis";
import { notices } from "./adapters/notices";
import { news } from "./adapters/news";
import { photoGallery } from "./adapters/photoGallery";
import { skating } from "./adapters/skating";
import { pool } from "./adapters/pool";
import { sportsCenter } from "./adapters/sportsCenter";
import { bundang } from "./adapters/bundang";
import { ilsan } from "./adapters/ilsan";
import { soccer } from "./adapters/soccer";
import { roses } from "./adapters/roses";
import { roseSquare } from "./adapters/roseSquare";
import { monthlyParking } from "./adapters/monthlyParking";
import { hotNews } from "./adapters/hotNews";
import { ecoPhotos } from "./adapters/ecoPhotos";
import { ecoGallery } from "./adapters/ecoGallery";
import { library } from "./adapters/library";
import { courses } from "./adapters/courses";
import { monthlyMembers } from "./adapters/monthlyMembers";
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
  notices,
  news,
  photoGallery,
  skating,
  pool,
  sportsCenter,
  bundang,
  ilsan,
  soccer,
  roses,
  roseSquare,
  monthlyParking,
  hotNews,
  ecoPhotos,
  ecoGallery,
  library,
  courses,
  monthlyMembers,
  tennis,
  facilities,
  nearbyFacilities,
  publicParking,
  realistic,
  sportsItems,
  inout2025,
  perf,
  kopis,
};

export type AdapterKey = keyof typeof adapters;

export async function loadAll() {
  return Promise.all(Object.values(adapters).map((a) => a.load().catch(() => null)));
}
