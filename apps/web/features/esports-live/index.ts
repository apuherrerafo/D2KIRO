// D2KIRO LIVE · API pública de la feature. Las rutas (app/esports-live/**) y la portada importan solo desde aquí.
export { EsportsLivePage, type EsportsLivePageProps } from "./EsportsLivePage";
export { SeriesDetailPage, type SeriesDetailPageProps } from "./SeriesDetailPage";
export { LiveShowcase, type LiveShowcaseProps } from "./LiveShowcase";
export { EsportsLiveWidget, type EsportsLiveWidgetProps } from "./EsportsLiveWidget";
export { LiveLabelsProvider } from "./labels-context";
export { pickShowcase, showcaseStateOf } from "./showcase-model";
export { parseLiveView } from "./components/LiveTabs";
export { isRealDataEnabled, parseSyntheticMode, readRealDataFlag, resolveSourceKind, REAL_DATA_FLAG } from "./source";
export { SYNTHETIC_SNAPSHOT } from "./fixtures";
export { ESPORTS_LIVE_PATH, COACH_PATH } from "./constants";
export type { LiveLabels, LiveSnapshot, LiveSourceKind, LiveView, ShowcaseCopy, ShowcaseState, SyntheticMode } from "./types";
