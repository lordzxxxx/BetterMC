import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { FeatureCollection, Geometry } from "geojson";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  ChevronDown,
  Compass,
  ExternalLink,
  LocateFixed,
  Maximize2,
  Minus,
  Minimize2,
  Navigation,
  Plus,
  SlidersHorizontal,
  Waves,
  X,
} from "lucide-react";
import {
  barangayMicrosites,
  type BarangayMicrositeProfile,
} from "./barangayProfiles";
import {
  BARANGAY_GIS_COLORS,
  buildUnavailableDateSnapshot,
  fetchLiveHydroTimeline,
  MALAYBALAY_CENTROIDS,
  MALAYBALAY_ESTABLISHMENTS,
  MALAYBALAY_OUTER_PERIMETER,
  MALAYBALAY_WATERWAYS,
  type BarangayFloodStat,
  type DateHydroSnapshot,
  type MalaybalayEstablishment,
  type MalaybalayFloodStatsFile,
  type MalaybalayWaterway,
  type NoahHazardScenario,
} from "./malaybalayGisData";

type BoundaryCollection = FeatureCollection<
  Geometry,
  { name: string; code: string; validOn: string }
>;

type FloodHazardCollection = FeatureCollection<
  Geometry,
  {
    code: string;
    barangay: string;
    hazard?: number;
    var?: number;
    level?: "low" | "medium" | "high";
    depth?: string;
  }
>;

type SelectedGisEntity =
  | {
      kind: "barangay";
      barangay: BarangayMicrositeProfile;
      floodStat?: BarangayFloodStat;
    }
  | {
      kind: "waterway";
      waterway: MalaybalayWaterway;
    }
  | {
      kind: "establishment";
      establishment: MalaybalayEstablishment;
    }
  | {
      kind: "floodzone";
      barangayName: string;
      barangayCode: string;
      level: "low" | "medium" | "high";
      depth: string;
      floodStat?: BarangayFloodStat;
    };

const FLOOD_COLORS: Record<"low" | "medium" | "high", string> = {
  low: "#facc15", // UP Project NOAH Low (0 - 0.5m)
  medium: "#f97316", // UP Project NOAH Medium (0.5 - 1.5m)
  high: "#dc2626", // UP Project NOAH High (>1.5m)
};

const FLOOD_OUTLINE_COLORS: Record<"low" | "medium" | "high", string> = {
  low: "#854d0e",
  medium: "#9a3412",
  high: "#7f1d1d",
};

function resolveHazardLevel(props: {
  level?: "low" | "medium" | "high";
  hazard?: number;
  var?: number;
}): "low" | "medium" | "high" {
  if (
    props.level === "low" ||
    props.level === "medium" ||
    props.level === "high"
  ) {
    return props.level;
  }
  const num = Number(props.hazard ?? props.var ?? 1);
  if (num === 3) return "high";
  if (num === 2) return "medium";
  return "low";
}

function resolveHazardDepth(level: "low" | "medium" | "high", depth?: string) {
  if (depth) return depth;
  if (level === "high") return ">1.5 m";
  if (level === "medium") return "0.5–1.5 m";
  return "0–0.5 m";
}

/**
 * Chaikin curve-smoothing for river polylines so waterways render as natural curves
 * rather than sharp jagged segments.
 */
function smoothRiverCoordinates(
  coords: [number, number][],
  iterations = 2,
): [number, number][] {
  let pts = coords;
  for (let iter = 0; iter < iterations; iter += 1) {
    if (pts.length < 3) break;
    const next: [number, number][] = [pts[0]];
    for (let i = 0; i < pts.length - 1; i += 1) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      next.push([0.75 * x0 + 0.25 * x1, 0.75 * y0 + 0.25 * y1]);
      next.push([0.25 * x0 + 0.75 * x1, 0.25 * y0 + 0.75 * y1]);
    }
    next.push(pts[pts.length - 1]);
    pts = next;
  }
  return pts.map(([lng, lat]) => [lat, lng]);
}

function getTodayManila(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
  }).format(new Date());
}

export default function MalaybalayGisMap({
  profile,
  initialBarangayCode,
  expanded = false,
}: {
  profile?: BarangayMicrositeProfile;
  initialBarangayCode?: string;
  compactHeader?: boolean;
  expanded?: boolean;
}) {
  const todayStr = useMemo(() => getTodayManila(), []);
  const selectedDate = todayStr;

  const [barangaySelection, setBarangaySelection] = useState<{
    propCode?: string;
    code: string;
  }>({
    propCode: profile?.code,
    code: profile?.code ?? initialBarangayCode ?? "ALL",
  });

  const activeBarangayCode =
    barangaySelection.propCode === profile?.code
      ? barangaySelection.code
      : (profile?.code ?? initialBarangayCode ?? "ALL");

  const setActiveBarangayCode = useCallback(
    (code: string) => {
      setBarangaySelection({ propCode: profile?.code, code });
    },
    [profile?.code],
  );

  const [noahScenario, setNoahScenario] = useState<NoahHazardScenario>("100yr");
  const [basemapStyle, setBasemapStyle] = useState<
    "street" | "satellite" | "topo"
  >("street");
  const [zoomLevel, setZoomLevel] = useState<number>(profile ? 13 : 11);

  const [showFloodLayer, setShowFloodLayer] = useState<boolean>(true);
  const [showRiversLayer, setShowRiversLayer] = useState<boolean>(true);
  const [showEstablishmentsLayer, setShowEstablishmentsLayer] =
    useState<boolean>(true);
  const [layerControlsOpen, setLayerControlsOpen] = useState(() =>
    typeof window === "undefined" || typeof window.matchMedia !== "function"
      ? true
      : !window.matchMedia("(max-width: 640px)").matches,
  );

  const [floodStatsFile, setFloodStatsFile] =
    useState<MalaybalayFloodStatsFile | null>(null);
  const [liveHydroMap, setLiveHydroMap] = useState<
    Record<string, DateHydroSnapshot>
  >({});
  const [selectedEntity, setSelectedEntity] =
    useState<SelectedGisEntity | null>(null);
  const [mapLoading, setMapLoading] = useState<boolean>(true);
  const [mapError, setMapError] = useState<boolean>(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [isFallbackFullscreen, setIsFallbackFullscreen] = useState(false);

  const mapElement = useRef<HTMLDivElement>(null);
  const mapStageElement = useRef<HTMLDivElement>(null);
  const leafletMapRef = useRef<import("leaflet").Map | null>(null);
  const boundariesRef = useRef<BoundaryCollection | null>(null);
  const flood100Ref = useRef<FloodHazardCollection | null>(null);
  const flood5Ref = useRef<FloodHazardCollection | null>(null);
  const layerGroupRef = useRef<import("leaflet").LayerGroup | null>(null);
  const tileLayerRef = useRef<import("leaflet").TileLayer | null>(null);
  const barangayBoundsMapRef = useRef<
    Map<string, import("leaflet").LatLngBounds>
  >(new Map());
  const fullCityBoundsRef = useRef<import("leaflet").LatLngBounds | null>(null);
  const lastZoomedCodeRef = useRef<string | null>(null);

  // Fetch modelled weather only; the map has no connected local river gauge.
  useEffect(() => {
    if (navigator.userAgent.includes("jsdom")) return;
    const controller = new AbortController();
    fetchLiveHydroTimeline(controller.signal)
      .then((data) => setLiveHydroMap(data))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const activeBarangayProfile = useMemo(
    () =>
      activeBarangayCode === "ALL"
        ? undefined
        : barangayMicrosites.find((b) => b.code === activeBarangayCode),
    [activeBarangayCode],
  );

  const currentHydroSnapshot: DateHydroSnapshot = useMemo(() => {
    return (
      liveHydroMap[selectedDate] ?? buildUnavailableDateSnapshot(selectedDate)
    );
  }, [liveHydroMap, selectedDate]);

  const activeBarangayFloodStat: BarangayFloodStat | undefined = useMemo(() => {
    if (!floodStatsFile || activeBarangayCode === "ALL") return undefined;
    return floodStatsFile.scenarios[noahScenario]?.[activeBarangayCode];
  }, [floodStatsFile, noahScenario, activeBarangayCode]);

  const citywideFloodTotals = useMemo(() => {
    const scenarioStats = floodStatsFile?.scenarios[noahScenario];
    if (!scenarioStats) return null;
    let low = 0;
    let medium = 0;
    let high = 0;
    let exposedKm2 = 0;
    Object.values(scenarioStats).forEach((st) => {
      low += st.low;
      medium += st.medium;
      high += st.high;
      exposedKm2 += st.exposedKm2;
    });
    return {
      low: Math.round(low * 100) / 100,
      medium: Math.round(medium * 100) / 100,
      high: Math.round(high * 100) / 100,
      exposedKm2: Math.round(exposedKm2 * 100) / 100,
    };
  }, [floodStatsFile, noahScenario]);

  // Initialize Leaflet Map bounded to Malaybalay City + preload NOAH datasets
  useEffect(() => {
    if (!mapElement.current || navigator.userAgent.includes("jsdom")) return;
    let disposed = false;

    const initMap = async () => {
      setMapLoading(true);
      setMapError(false);
      try {
        const [
          leafletModule,
          boundaryRes,
          flood100Res,
          flood5Res,
          floodStatsRes,
        ] = await Promise.all([
          import("leaflet"),
          fetch("/data/malaybalay-barangays.geojson"),
          fetch("/data/malaybalay-flood-100yr.geojson"),
          fetch("/data/malaybalay-flood-5yr.geojson"),
          fetch("/data/malaybalay-flood-stats.json"),
        ]);
        if (!boundaryRes.ok) throw new Error("Boundary data unavailable");
        const boundaries = (await boundaryRes.json()) as BoundaryCollection;
        boundariesRef.current = boundaries;

        if (flood100Res.ok) {
          flood100Ref.current =
            (await flood100Res.json()) as FloodHazardCollection;
        }
        if (flood5Res.ok) {
          flood5Ref.current = (await flood5Res.json()) as FloodHazardCollection;
        }
        if (floodStatsRes.ok) {
          const statsJson =
            (await floodStatsRes.json()) as MalaybalayFloodStatsFile;
          if (!disposed) setFloodStatsFile(statsJson);
        }

        if (disposed || !mapElement.current) return;

        const L = leafletModule.default;
        const malaybalayMaxBounds = L.latLngBounds(
          [7.9, 124.92],
          [8.36, 125.46],
        );

        const map = L.map(mapElement.current, {
          center: [8.145, 125.165],
          zoom: 11,
          minZoom: 10,
          maxZoom: 18,
          maxBounds: malaybalayMaxBounds,
          maxBoundsViscosity: 0.92,
          renderer: L.svg({ padding: 1.0 }),
          zoomControl: false,
          attributionControl: true,
          scrollWheelZoom: true,
          doubleClickZoom: true,
          dragging: true,
          touchZoom: true,
          boxZoom: true,
          keyboard: true,
        });
        leafletMapRef.current = map;

        map.on("zoomend", () => {
          setZoomLevel(Math.round(map.getZoom()));
        });

        // Dedicated panes so Outside Mask, Barangays, NOAH Flood, Rivers, Establishments, and Indicator Labels stack cleanly
        const maskPane = map.createPane("outsideCityMaskPane");
        maskPane.style.zIndex = "405";
        const brgyPane = map.createPane("barangayPane");
        brgyPane.style.zIndex = "415";
        const floodPane = map.createPane("noahFloodPane");
        floodPane.style.zIndex = "435";
        const riverPane = map.createPane("riverPane");
        riverPane.style.zIndex = "455";
        const markerPane = map.createPane("establishmentPane");
        markerPane.style.zIndex = "475";
        const labelPane = map.createPane("indicatorLabelPane");
        labelPane.style.zIndex = "490";

        const initialTile = L.tileLayer(
          "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
          {
            maxZoom: 19,
            keepBuffer: 8,
            attribution:
              '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · <a href="https://noah.up.edu.ph/">UP Project NOAH</a>',
          },
        ).addTo(map);
        tileLayerRef.current = initialTile;

        const layerGroup = L.layerGroup().addTo(map);
        layerGroupRef.current = layerGroup;

        // Precompute bounds for all 46 barangays + Malaybalay City
        const bMap = new Map<string, import("leaflet").LatLngBounds>();
        let cityBounds: import("leaflet").LatLngBounds | null = null;
        boundaries.features.forEach((f) => {
          const tempLayer = L.geoJSON(f);
          const b = tempLayer.getBounds();
          if (b.isValid()) {
            bMap.set(f.properties.code, b);
            if (!cityBounds) {
              cityBounds = L.latLngBounds(b.getSouthWest(), b.getNorthEast());
            } else {
              cityBounds.extend(b);
            }
          }
        });
        barangayBoundsMapRef.current = bMap;
        fullCityBoundsRef.current = cityBounds;

        window.setTimeout(() => {
          if (!disposed && leafletMapRef.current) {
            leafletMapRef.current.invalidateSize();
          }
        }, 100);

        if (!disposed) setMapLoading(false);
      } catch {
        if (!disposed) {
          setMapLoading(false);
          setMapError(true);
        }
      }
    };

    void initMap();
    return () => {
      disposed = true;
      leafletMapRef.current?.remove();
      leafletMapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const stage = mapStageElement.current;
    if (!stage) return;

    const resizeMap = () => {
      window.requestAnimationFrame(() => leafletMapRef.current?.invalidateSize({ pan: false }));
    };
    const observer = typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(resizeMap)
      : null;
    observer?.observe(stage);

    const syncFullscreen = () => {
      setIsNativeFullscreen(document.fullscreenElement === stage);
      resizeMap();
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && isFallbackFullscreen) {
        setIsFallbackFullscreen(false);
      }
    };

    document.addEventListener("fullscreenchange", syncFullscreen);
    window.addEventListener("keydown", handleEscape);
    return () => {
      observer?.disconnect();
      document.removeEventListener("fullscreenchange", syncFullscreen);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [isFallbackFullscreen]);

  useEffect(() => {
    document.body.classList.toggle("noah-map-fullscreen-open", isFallbackFullscreen);
    return () => document.body.classList.remove("noah-map-fullscreen-open");
  }, [isFallbackFullscreen]);

  // Switch between Street, Satellite, and Terrain basemaps without resetting zoom/pan
  useEffect(() => {
    const map = leafletMapRef.current;
    if (!map || mapLoading) return;

    let cancelled = false;
    import("leaflet").then((leafletModule) => {
      if (cancelled || !leafletMapRef.current) return;
      const L = leafletModule.default;
      if (tileLayerRef.current) {
        tileLayerRef.current.remove();
      }
      const tileUrl =
        basemapStyle === "satellite"
          ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          : basemapStyle === "topo"
            ? "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png"
            : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

      const attribution =
        basemapStyle === "satellite"
          ? "Tiles &copy; Esri &mdash; Esri, Maxar, Earthstar Geographics · UP Project NOAH"
          : basemapStyle === "topo"
            ? "Map data: &copy; OpenStreetMap, SRTM | Style: &copy; OpenTopoMap · UP Project NOAH"
            : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · <a href="https://noah.up.edu.ph/">UP Project NOAH</a>';

      const tl = L.tileLayer(tileUrl, {
        maxZoom: 19,
        keepBuffer: 8,
        attribution,
      }).addTo(leafletMapRef.current);
      tl.bringToBack();
      tileLayerRef.current = tl;
    });

    return () => {
      cancelled = true;
    };
  }, [basemapStyle, mapLoading]);

  // Fly/Zoom ONLY when activeBarangayCode changes
  useEffect(() => {
    const map = leafletMapRef.current;
    if (!map || mapLoading) return;
    if (lastZoomedCodeRef.current === activeBarangayCode) return;
    lastZoomedCodeRef.current = activeBarangayCode;

    map.invalidateSize();
    if (activeBarangayCode === "ALL") {
      if (fullCityBoundsRef.current?.isValid()) {
        map.flyToBounds(fullCityBoundsRef.current, {
          padding: [28, 28],
          maxZoom: expanded ? 13 : 12,
          duration: 0.6,
        });
      }
    } else {
      const bBounds = barangayBoundsMapRef.current.get(activeBarangayCode);
      if (bBounds?.isValid()) {
        map.flyToBounds(bBounds, {
          padding: [54, 54],
          maxZoom: 14,
          duration: 0.6,
        });
      }
    }
  }, [activeBarangayCode, expanded, mapLoading]);

  // Render Outside-Malaybalay Blur Mask, 46 Barangays, 3D Extrusions, NOAH Flood Zones, Rivers, Establishments, and Line Indicators
  useEffect(() => {
    const map = leafletMapRef.current;
    const layerGroup = layerGroupRef.current;
    const boundaries = boundariesRef.current;
    if (!map || !layerGroup || !boundaries || mapLoading) return;

    let cancelled = false;
    import("leaflet").then((leafletModule) => {
      if (cancelled || !leafletMapRef.current || !layerGroupRef.current) return;
      const L = leafletModule.default;
      layerGroup.clearLayers();

      // 0. Blur & Mask Everything Outside Malaybalay City so focus stays 100% on Malaybalay City
      const cityHoleLatLngs = MALAYBALAY_OUTER_PERIMETER.map(
        ([lng, lat]) => [lat, lng] as [number, number],
      );
      const worldOuterLatLngs: [number, number][] = [
        [-85, -179],
        [-85, 179],
        [85, 179],
        [85, -179],
        [-85, -179],
      ];

      // Frosted mask covering all municipalities outside Malaybalay City
      L.polygon([worldOuterLatLngs, cityHoleLatLngs], {
        pane: "outsideCityMaskPane",
        fillRule: "evenodd",
        className: "gis-outside-malaybalay-mask",
        stroke: false,
        fillColor: basemapStyle === "satellite" ? "#0f172a" : "#e2e8f0",
        fillOpacity: basemapStyle === "satellite" ? 0.84 : 0.88,
        interactive: false,
      }).addTo(layerGroup);

      // Soft feathered blur halo around Malaybalay's outer city boundary
      L.polyline(cityHoleLatLngs, {
        pane: "outsideCityMaskPane",
        color: basemapStyle === "satellite" ? "#0f172a" : "#cbd5e1",
        weight: 22,
        opacity: 0.65,
        lineJoin: "round",
        interactive: false,
      }).addTo(layerGroup);

      // Crisp Malaybalay City Outer Jurisdiction Boundary Indicator Line
      const cityPerimeterLine = L.polyline(cityHoleLatLngs, {
        pane: "barangayPane",
        color: "#1e3a8a",
        weight: 3.5,
        opacity: 0.95,
        dashArray: "10, 5",
        interactive: false,
      });
      cityPerimeterLine.addTo(layerGroup);

      // 1. Render all 46 barangay polygons inside Malaybalay City
      boundaries.features.forEach((feature) => {
        const code = feature.properties.code;
        const name = feature.properties.name;
        const bProfile = barangayMicrosites.find((b) => b.code === code);
        const color = BARANGAY_GIS_COLORS[code] ?? "#2563eb";
        const isFocused =
          activeBarangayCode !== "ALL" && code === activeBarangayCode;

        const brgyLayer = L.geoJSON(feature, {
          pane: "barangayPane",
          style: {
            className: isFocused
              ? "gis-brgy-polygon is-focused-active"
              : "gis-brgy-polygon",
            color: isFocused
              ? "#0f172a"
              : basemapStyle === "satellite"
                ? "#f8fafc"
                : color,
            weight: isFocused ? 4 : 1.8,
            opacity: isFocused ? 1 : 0.82,
            fillColor: color,
            fillOpacity: isFocused
              ? 0.22
              : activeBarangayCode !== "ALL"
                ? 0.13
                : 0.22,
          },
        });

        brgyLayer.on("click", () => {
          setActiveBarangayCode(code);
          if (bProfile) {
            setSelectedEntity({
              kind: "barangay",
              barangay: bProfile,
              floodStat: floodStatsFile?.scenarios[noahScenario]?.[code],
            });
          }
        });

        const stat = floodStatsFile?.scenarios[noahScenario]?.[code];
        brgyLayer.bindTooltip(
          `<strong>Brgy. ${name}</strong> (${bProfile?.classification ?? "Malaybalay"})<br/>` +
            `PSGC ${code} · Pop. ${bProfile?.population.toLocaleString("en-PH") ?? "—"}` +
            (stat
              ? `<br/>NOAH ${noahScenario.toUpperCase()} Flood Zone: <b>${stat.exposedKm2} km² (${stat.exposedShare}%)</b>`
              : ""),
          {
            sticky: false,
            direction: "top",
            className: "noah-hud-tooltip",
          },
        );

        brgyLayer.addTo(layerGroup);

        // Focused Barangay Boundary Indicator Line + On-Map Barangay Label Badge
        if (isFocused) {
          L.geoJSON(feature, {
            pane: "barangayPane",
            style: {
              color: "#facc15",
              weight: 2.5,
              opacity: 1,
              fillOpacity: 0,
              dashArray: "7, 5",
            },
            interactive: false,
          }).addTo(layerGroup);

          const centroid = MALAYBALAY_CENTROIDS[code];
          if (centroid) {
            const brgyBadge = L.marker([centroid[1], centroid[0]], {
              pane: "indicatorLabelPane",
              icon: L.divIcon({
                className: "gis-active-brgy-indicator",
                html: `<span><i style="background:${color}"></i>Brgy. ${name}</span>`,
                iconSize: [140, 26],
                iconAnchor: [70, 13],
              }),
            });
            brgyBadge.on("click", () => {
              if (bProfile) {
                setSelectedEntity({
                  kind: "barangay",
                  barangay: bProfile,
                  floodStat: stat,
                });
              }
            });
            brgyBadge.addTo(layerGroup);
          }
        }
      });

      // 2. Render UP Project NOAH Flood Hazard Polygons in 'noahFloodPane'
      const activeFloodCollection =
        noahScenario === "5yr" && flood5Ref.current
          ? flood5Ref.current
          : flood100Ref.current;

      if (showFloodLayer && activeFloodCollection) {
        activeFloodCollection.features.forEach((f) => {
          const fCode = f.properties.code;
          const isTargetBrgy =
            activeBarangayCode === "ALL" || fCode === activeBarangayCode;
          const level = resolveHazardLevel(f.properties);
          const depth = resolveHazardDepth(level, f.properties.depth);
          const hazardColor = FLOOD_COLORS[level];

          const baseOpacity =
            level === "high" ? 0.88 : level === "medium" ? 0.82 : 0.74;

          const fLayer = L.geoJSON(f, {
            pane: "noahFloodPane",
            style: {
              color: FLOOD_OUTLINE_COLORS[level],
              weight: isTargetBrgy ? 1.8 : 1.15,
              opacity: isTargetBrgy ? 1 : 0.82,
              fillColor: hazardColor,
              fillOpacity: isTargetBrgy ? baseOpacity : baseOpacity * 0.76,
            },
          });

          fLayer.on("click", (e) => {
            L.DomEvent.stopPropagation(e);
            setSelectedEntity({
              kind: "floodzone",
              barangayName: f.properties.barangay,
              barangayCode: fCode,
              level,
              depth,
              floodStat: floodStatsFile?.scenarios[noahScenario]?.[fCode],
            });
          });

          fLayer.bindTooltip(
            `<strong>UP Project NOAH: ${level.toUpperCase()} Flood Hazard (${depth})</strong><br/>Brgy. ${f.properties.barangay} · ${noahScenario === "100yr" ? "100-Year Return" : "5-Year Return"}`,
            {
              sticky: false,
              direction: "top",
              className: "noah-hud-tooltip",
            },
          );

          fLayer.addTo(layerGroup);
        });
      }

      // 3. Render Smooth Sawaga River & Malaybalay Waterways + Clear On-Map River Indicator Pills
      if (showRiversLayer) {
        MALAYBALAY_WATERWAYS.forEach((river) => {
          const smoothLatLngs = smoothRiverCoordinates(river.coordinates, 2);

          // Outer river stage casing halo
          L.polyline(smoothLatLngs, {
            pane: "riverPane",
            color: "#0f172a",
            weight: river.widthPx + 3.5,
            opacity: 0.55,
            lineCap: "round",
            lineJoin: "round",
            interactive: false,
          }).addTo(layerGroup);

          // Main waterway channel line
          const riverLine = L.polyline(smoothLatLngs, {
            pane: "riverPane",
            color: river.color,
            weight: river.widthPx + 0.8,
            opacity: 0.98,
            lineCap: "round",
            lineJoin: "round",
          });

          riverLine.on("click", (e) => {
            L.DomEvent.stopPropagation(e);
            setSelectedEntity({
              kind: "waterway",
              waterway: river,
            });
          });

          riverLine.bindTooltip(
            `<strong>${river.name}</strong> (${river.localName})<br/>Illustrative waterway line; check official advisories for current conditions`,
            {
              sticky: false,
              direction: "top",
              className: "noah-hud-tooltip",
            },
          );

          riverLine.addTo(layerGroup);

          // Inner flow-direction indicator line
          L.polyline(smoothLatLngs, {
            pane: "riverPane",
            color: "#e0f2fe",
            weight: 1.4,
            opacity: 0.85,
            dashArray: "5, 9",
            interactive: false,
          }).addTo(layerGroup);

          // Clear On-Map River Indicator Pill at the river's midpoint
          const midPt =
            river.coordinates[Math.floor(river.coordinates.length / 2)];
          if (midPt) {
            const shortName = river.name.split("(")[0].trim();
            const riverBadge = L.marker([midPt[1], midPt[0]], {
              pane: "indicatorLabelPane",
              icon: L.divIcon({
                className: `gis-river-indicator gis-river-indicator--${river.id}`,
                html: `<button type="button" class="gis-river-marker-label" aria-label="Focus ${river.name}">${shortName}</button>`,
                iconSize: [132, 22],
                iconAnchor: [66, 11],
              }),
            });
            riverBadge.on("click", (e) => {
              L.DomEvent.stopPropagation(e);
              setSelectedEntity({
                kind: "waterway",
                waterway: river,
              });
            });
            riverBadge.addTo(layerGroup);
          }
        });
      }

      // 4. Render Establishments & Barangay Halls in 'establishmentPane'
      if (showEstablishmentsLayer) {
        MALAYBALAY_ESTABLISHMENTS.forEach((est) => {
          const [lng, lat] = est.coordinates;
          const isFocusedBrgyEst =
            activeBarangayCode !== "ALL" &&
            est.barangayCode === activeBarangayCode;
          const markerColor =
            est.category === "Hospital & Health"
              ? "#dc2626"
              : est.category === "Government & DRRMO"
                ? "#1d4ed8"
                : est.category === "School & University"
                  ? "#7c3aed"
                  : est.category === "Market & Transport"
                    ? "#d97706"
                    : est.category === "Landmark & Watershed"
                      ? "#0891b2"
                      : "#059669";

          const marker = L.circleMarker([lat, lng], {
            pane: "establishmentPane",
            radius: isFocusedBrgyEst
              ? 8.5
              : est.category === "Barangay Hall"
                ? 5.5
                : 7.5,
            color: "#ffffff",
            weight: isFocusedBrgyEst ? 2.5 : 2,
            fillColor: markerColor,
            fillOpacity: 0.96,
          });

          marker.on("click", (e) => {
            L.DomEvent.stopPropagation(e);
            setSelectedEntity({
              kind: "establishment",
              establishment: est,
            });
          });

          marker.bindTooltip(
            `<strong>${est.name}</strong><br/>${est.category} · Brgy. ${est.barangayName}`,
            { direction: "top", className: "noah-hud-tooltip" },
          );

          marker.addTo(layerGroup);
        });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    activeBarangayCode,
    setActiveBarangayCode,
    noahScenario,
    basemapStyle,
    showFloodLayer,
    showRiversLayer,
    showEstablishmentsLayer,
    currentHydroSnapshot.alertLevel,
    currentHydroSnapshot.sawagaWaterLevelM,
    currentHydroSnapshot.sawagaDischargeM3s,
    floodStatsFile,
    mapLoading,
  ]);

  // Interactive Zoom & Pan Navigation Helpers
  const handleZoomIn = () => {
    leafletMapRef.current?.zoomIn(1, { animate: true });
  };

  const handleZoomOut = () => {
    leafletMapRef.current?.zoomOut(1, { animate: true });
  };

  const handleZoomToActiveBarangay = () => {
    const map = leafletMapRef.current;
    if (!map) return;
    if (activeBarangayCode === "ALL") {
      if (fullCityBoundsRef.current?.isValid()) {
        map.flyToBounds(fullCityBoundsRef.current, {
          padding: [28, 28],
          maxZoom: expanded ? 13 : 12,
          duration: 0.55,
        });
      }
    } else {
      const bBounds = barangayBoundsMapRef.current.get(activeBarangayCode);
      if (bBounds?.isValid()) {
        map.flyToBounds(bBounds, {
          padding: [48, 48],
          maxZoom: 14,
          duration: 0.55,
        });
      }
    }
  };

  const toggleMapFullscreen = async () => {
    const stage = mapStageElement.current;
    if (!stage) return;
    if (isNativeFullscreen) {
      try {
        await document.exitFullscreen?.();
      } catch {
        setIsFallbackFullscreen(false);
      }
      return;
    }
    if (isFallbackFullscreen) {
      setIsFallbackFullscreen(false);
      return;
    }
    if (stage.requestFullscreen) {
      try {
        await stage.requestFullscreen();
        return;
      } catch {
        // Use the viewport fallback on browsers that reject element fullscreen.
      }
    }
    setIsFallbackFullscreen(true);
  };

  const handleJumpChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (!val) return;
    if (val.startsWith("river:")) {
      const rId = val.replace("river:", "");
      const r = MALAYBALAY_WATERWAYS.find((w) => w.id === rId);
      if (r && leafletMapRef.current) {
        const mid = r.coordinates[Math.floor(r.coordinates.length / 2)];
        leafletMapRef.current.flyTo([mid[1], mid[0]], 13, { duration: 0.5 });
        setSelectedEntity({ kind: "waterway", waterway: r });
      }
    } else if (val.startsWith("est:")) {
      const eId = val.replace("est:", "");
      const est = MALAYBALAY_ESTABLISHMENTS.find((item) => item.id === eId);
      if (est && leafletMapRef.current) {
        leafletMapRef.current.flyTo(
          [est.coordinates[1], est.coordinates[0]],
          15,
          { duration: 0.5 },
        );
        setSelectedEntity({
          kind: "establishment",
          establishment: est,
        });
      }
    }
  };

  return (
    <div className={`noah-clean-gis${expanded ? " is-expanded" : ""}`}>
      {/* Organized Civic GIS Control Hub */}
      <div
        className="noah-clean-toolbar"
        role="region"
        aria-label="Malaybalay flood, river, and forecast map controls"
      >
        {/* Card Header & Live Telemetry Status */}
        <div className="noah-toolbar-header">
          <div className="noah-toolbar-title-group">
            <span className="noah-toolbar-eyebrow">
              <Compass aria-hidden="true" /> Interactive Civic GIS
            </span>
            <h3 className="noah-toolbar-heading">Malaybalay flood hazard and weather map</h3>
          </div>
          <div className="noah-toolbar-meta">
            {activeBarangayCode !== "ALL" && (
              <button
                type="button"
                className="noah-active-brgy-pill"
                onClick={() => {
                  setActiveBarangayCode("ALL");
                  setSelectedEntity(null);
                }}
                title="Clear filter and view all 46 barangays"
              >
                <span>
                  Brgy. {activeBarangayProfile?.name ?? activeBarangayCode}
                </span>
                <X aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Section 1: Navigation & Geographic Filter */}
        <div className="noah-toolbar-section noah-section-geo">
          <div className="noah-input-group">
            <label className="noah-clean-control">
              <span>Barangay Focus</span>
              <select
                aria-label="Select active barangay in Malaybalay GIS"
                value={activeBarangayCode}
                onChange={(e) => {
                  const code = e.target.value;
                  setActiveBarangayCode(code);
                  if (code === "ALL") setSelectedEntity(null);
                }}
              >
                <option value="ALL">All 46 Barangays</option>
                {barangayMicrosites.map((b) => (
                  <option key={b.code} value={b.code}>
                    Brgy. {b.name} ({b.classification})
                  </option>
                ))}
              </select>
            </label>

            <label className="noah-clean-control">
              <span>Jump to Landmark / River</span>
              <select
                aria-label="Jump to Malaybalay river or establishment"
                defaultValue=""
                onChange={handleJumpChange}
              >
                <option value="">Select river or landmark…</option>
                <optgroup label="Malaybalay Rivers & Waterways">
                  {MALAYBALAY_WATERWAYS.map((w) => (
                    <option key={w.id} value={`river:${w.id}`}>
                      {w.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Key Establishments & Evacuation Sites">
                  {MALAYBALAY_ESTABLISHMENTS.slice(0, 16).map((est) => (
                    <option key={est.id} value={`est:${est.id}`}>
                      {est.name} ({est.barangayName})
                    </option>
                  ))}
                </optgroup>
              </select>
            </label>

            <div className="noah-clean-control">
              <span>Basemap Style</span>
              <div
                className="noah-segmented-group"
                role="group"
                aria-label="Basemap style"
              >
                <button
                  type="button"
                  className={basemapStyle === "topo" ? "is-active" : ""}
                  aria-pressed={basemapStyle === "topo"}
                  onClick={() => setBasemapStyle("topo")}
                  title="Terrain elevation contours and shaded relief"
                >
                  Terrain
                </button>
                <button
                  type="button"
                  className={basemapStyle === "satellite" ? "is-active" : ""}
                  aria-pressed={basemapStyle === "satellite"}
                  onClick={() => setBasemapStyle("satellite")}
                  title="Satellite basemap for geographic context; imagery date varies by tile"
                >
                  Satellite
                </button>
                <button
                  type="button"
                  className={basemapStyle === "street" ? "is-active" : ""}
                  aria-pressed={basemapStyle === "street"}
                  onClick={() => setBasemapStyle("street")}
                  title="Detailed street map and road networks"
                >
                  Street
                </button>
              </div>
            </div>
          </div>
          {basemapStyle === "satellite" && <p className="noah-imagery-note">Esri imagery is geographic context. Observation date and resolution vary by tile and are not verified here; this view does not show live flooding.</p>}
        </div>

        <details
          className="noah-advanced-controls"
          open={layerControlsOpen}
          onToggle={(event) => setLayerControlsOpen(event.currentTarget.open)}
        >
          <summary>
            <span><SlidersHorizontal aria-hidden="true" /> Map layers</span>
            <ChevronDown aria-hidden="true" className="noah-advanced-chevron" />
          </summary>
          <div className="noah-advanced-controls-content">
        {/* Section 2: Map data layer controls */}
        <div className="noah-toolbar-section noah-section-map-layers">
          {/* Data Layers */}
          <div className="noah-control-block">
            <span className="noah-block-label">Data Layers</span>
            <div className="noah-button-row">
              <div className="noah-layer-composite">
                <button
                  type="button"
                  className={`noah-layer-toggle ${
                    showFloodLayer ? "is-active" : ""
                  }`}
                  aria-pressed={showFloodLayer}
                  onClick={() => setShowFloodLayer((v) => !v)}
                  title="Toggle UP Project NOAH Flood Hazard overlay"
                >
                  <AlertTriangle aria-hidden="true" />
                  <span>Flood Hazard</span>
                </button>
                <select
                  aria-label="Select NOAH flood hazard return period"
                  value={noahScenario}
                  onChange={(e) => {
                    setNoahScenario(e.target.value as NoahHazardScenario);
                    setShowFloodLayer(true);
                  }}
                  className="noah-scenario-select"
                >
                  <option value="100yr">100-Year</option>
                  <option value="5yr">5-Year</option>
                </select>
              </div>

              <button
                type="button"
                className={`noah-layer-toggle ${
                  showRiversLayer ? "is-active" : ""
                }`}
                aria-pressed={showRiversLayer}
                onClick={() => setShowRiversLayer((v) => !v)}
                title="Toggle Sawaga River, tributaries, and waterways"
              >
                <Waves aria-hidden="true" />
                <span>Sawaga & Rivers</span>
              </button>

              <button
                type="button"
                className={`noah-layer-toggle ${
                  showEstablishmentsLayer ? "is-active" : ""
                }`}
                aria-pressed={showEstablishmentsLayer}
                onClick={() => setShowEstablishmentsLayer((v) => !v)}
                title="Toggle hospitals, barangay halls, and evacuation facilities"
              >
                <Building2 aria-hidden="true" />
                <span>Facilities</span>
              </button>
            </div>
          </div>

        </div>
          </div>
        </details>
      </div>

      {/* Main interactive map stage. The map remains north-up for consistent reference. */}
      <div
        ref={mapStageElement}
        className={`barangay-map-card noah-clean-map-stage${isFallbackFullscreen ? " is-fallback-fullscreen" : ""}`}
      >
        {mapLoading && (
          <div
            className="map-loading-skeleton"
            role="status"
            aria-live="polite"
          >
            <span className="skeleton-block" />
            <span>Loading Malaybalay interactive GIS map…</span>
          </div>
        )}

        <div
          ref={mapElement}
          className="barangay-map-canvas noah-clean-map-canvas"
          role="region"
          tabIndex={0}
          aria-label={
            profile
              ? `Interactive Project NOAH flood hazard map, waterways, and facilities focused on Barangay ${profile.name}`
              : "Interactive UP Project NOAH flood hazard map, waterways, and facilities for Malaybalay City and its 46 barangays"
          }
        />

        {/* Floating map navigation controls */}
        <div
          className="noah-map-controls-stack"
          role="group"
          aria-label="Map navigation controls"
        >
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Zoom in"
            title="Zoom in"
          >
            <Plus aria-hidden="true" />
          </button>
          <span className="noah-zoom-indicator" title="Current zoom level">
            {zoomLevel}x
          </span>
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Zoom out"
            title="Zoom out"
          >
            <Minus aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleZoomToActiveBarangay}
            aria-label="Center on active area"
            title="Center on active barangay or city"
          >
            <LocateFixed aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => void toggleMapFullscreen()}
            aria-label={isNativeFullscreen || isFallbackFullscreen ? "Exit full screen map" : "Open full screen map"}
            aria-pressed={isNativeFullscreen || isFallbackFullscreen}
            title={isNativeFullscreen || isFallbackFullscreen ? "Exit full screen" : "Open full screen"}
          >
            {isNativeFullscreen || isFallbackFullscreen
              ? <Minimize2 aria-hidden="true" />
              : <Maximize2 aria-hidden="true" />}
          </button>
        </div>

        {mapError && (
          <p role="status" className="noah-map-error">
            The interactive map could not load. Check your connection or use the
            controls above.
          </p>
        )}
      </div>

      {/* Integrated Active Barangay / Citywide Flood Summary Strip */}
      <div className="noah-summary-strip">
        <div className="noah-summary-content">
          <span
            className="noah-summary-swatch"
            style={{
              background: activeBarangayProfile
                ? BARANGAY_GIS_COLORS[activeBarangayProfile.code] ?? "#2563eb"
                : "#1d4ed8",
            }}
          />
          <div className="noah-summary-text">
            <strong>
              {activeBarangayProfile ? (
                <>
                  Brgy. {activeBarangayProfile.name} · PB{" "}
                  {activeBarangayProfile.punongBarangay}
                </>
              ) : (
                <>
                  Malaybalay City (All 46 Barangays) · UP Project NOAH{" "}
                  {noahScenario.toUpperCase()}
                </>
              )}
            </strong>
            <p>
              {activeBarangayProfile ? (
                <>
                  Pop. {activeBarangayProfile.population.toLocaleString("en-PH")} ·{" "}
                  {activeBarangayFloodStat
                    ? `NOAH ${noahScenario.toUpperCase()} Flood-Prone: ${activeBarangayFloodStat.exposedKm2} km² (${activeBarangayFloodStat.exposedShare}%) — High: ${activeBarangayFloodStat.high} km², Med: ${activeBarangayFloodStat.medium} km², Low: ${activeBarangayFloodStat.low} km²`
                    : `PSGC ${activeBarangayProfile.code}`}
                </>
              ) : (
                <>
                  {citywideFloodTotals
                    ? `Mapped hazard area: ${citywideFloodTotals.exposedKm2} km² (high ${citywideFloodTotals.high}, medium ${citywideFloodTotals.medium}, low ${citywideFloodTotals.low} km²). This is scenario exposure, not current flooding.`
                    : "Mapped hazard totals are loading or unavailable; no current flood extent is inferred."}
                </>
              )}
            </p>
          </div>
        </div>
        {activeBarangayProfile && (
          <button
            type="button"
            className="noah-summary-inspect-btn"
            onClick={() =>
              setSelectedEntity({
                kind: "barangay",
                barangay: activeBarangayProfile,
                floodStat: activeBarangayFloodStat,
              })
            }
          >
            Barangay NOAH Table <ArrowRight aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Bottom Legend & Clear Line Indicators Bar */}
      <div className="noah-clean-footer">
        <div className="noah-clean-legend">
          <strong>
            <a
              href="https://noah.up.edu.ph/"
              target="_blank"
              rel="noreferrer"
            >
              UP Project NOAH
            </a>{" "}
            ({noahScenario === "100yr" ? "100-Yr" : "5-Yr"}):
          </strong>
          <span>
            <i style={{ background: FLOOD_COLORS.high }} /> High (&gt;1.5m)
          </span>
          <span>
            <i style={{ background: FLOOD_COLORS.medium }} /> Medium (0.5–1.5m)
          </span>
          <span>
            <i style={{ background: FLOOD_COLORS.low }} /> Low (0–0.5m)
          </span>
          <span>
            <i className="legend-line-river" /> Sawaga & Rivers
          </span>
          <span>
            <i className="legend-line-focus" /> Active Barangay Border
          </span>
          <span>
            <i className="legend-line-city" /> Malaybalay City Perimeter
          </span>
        </div>

        <div className="noah-clean-telemetry">
          <span>
            <strong>{currentHydroSnapshot.date}:</strong>{" "}
            {currentHydroSnapshot.rainfallMm === null ? "Weather model unavailable" : `${currentHydroSnapshot.rainfallMm} mm modelled daily rain`}
            {currentHydroSnapshot.rainProbabilityPct === null ? "" : ` · ${currentHydroSnapshot.rainProbabilityPct}% peak rain chance`}
          </span>
          <button
            type="button"
            className="noah-clean-link-btn"
            onClick={() =>
              setSelectedEntity({
                kind: "waterway",
                waterway: MALAYBALAY_WATERWAYS[0],
              })
            }
          >
            River and source notes <ArrowRight aria-hidden="true" />
          </button>
        </div>
        <p className="noah-source-clarity">
          Scenario-based hazard zones, not live flooding. UP Project NOAH layer files reviewed {floodStatsFile?.verifiedOn ?? "date unavailable"}; barangay boundaries are indicative, not legal survey lines. Forecast values are modelled by Open-Meteo. For active warnings, check <a href="https://www.pagasa.dost.gov.ph/flood" target="_blank" rel="noreferrer">PAGASA flood bulletins</a> and <a href="https://www.pagasa.dost.gov.ph/regional-forecast/minprsd" target="_blank" rel="noreferrer">Mindanao advisories</a>.
        </p>
      </div>

      {/* Popup Modal when any Barangay, Flood Zone, River, or Establishment is clicked */}
      {selectedEntity && (
        <div
          className="barangay-popout-backdrop noah-gis-popout-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Malaybalay GIS feature inspection popout"
          onClick={() => setSelectedEntity(null)}
        >
          <div
            className="barangay-popout-modal noah-gis-popout-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="barangay-popout-header">
              <div className="barangay-popout-brand">
                <span className="barangay-icon-tile">
                  {selectedEntity.kind === "waterway" ? (
                    <Waves aria-hidden="true" />
                  ) : selectedEntity.kind === "establishment" ? (
                    <Building2 aria-hidden="true" />
                  ) : selectedEntity.kind === "floodzone" ? (
                    <AlertTriangle aria-hidden="true" />
                  ) : (
                    <Navigation aria-hidden="true" />
                  )}
                </span>
                <div>
                  <span className="eyebrow">
                    {selectedEntity.kind === "waterway"
                      ? `Malaybalay River Telemetry · ${selectedDate}`
                      : selectedEntity.kind === "establishment"
                        ? `${selectedEntity.establishment.category} · Barangay ${selectedEntity.establishment.barangayName}`
                        : selectedEntity.kind === "floodzone"
                          ? `UP Project NOAH ${noahScenario.toUpperCase()} Flood Hazard Zone`
                          : `Barangay GIS Profile · PSGC ${selectedEntity.barangay.code}`}
                  </span>
                  <h3>
                    {selectedEntity.kind === "waterway"
                      ? `${selectedEntity.waterway.name} (${selectedEntity.waterway.localName})`
                      : selectedEntity.kind === "establishment"
                        ? selectedEntity.establishment.name
                        : selectedEntity.kind === "floodzone"
                          ? `Barangay ${selectedEntity.barangayName} — ${selectedEntity.level.toUpperCase()} Flood Hazard (${selectedEntity.depth})`
                          : `Barangay ${selectedEntity.barangay.name}`}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                className="barangay-popout-close"
                aria-label="Close GIS popout"
                onClick={() => setSelectedEntity(null)}
              >
                <X aria-hidden="true" />
              </button>
            </div>

            <div className="barangay-popout-body">
              {selectedEntity.kind === "waterway" && (
                <>
                  <p>{selectedEntity.waterway.description}</p>
                  <div className="popout-table-wrap">
                    <table className="popout-structured-table">
                      <tbody>
                        <tr>
                          <th scope="row">Watershed / Basin</th>
                          <td>{selectedEntity.waterway.basin}</td>
                        </tr>
                        <tr>
                          <th scope="row">Map layer</th>
                          <td>Illustrative waterway line; confirm its exact course with the official map.</td>
                        </tr>
                        <tr>
                          <th scope="row">Current advice</th>
                          <td>Follow PAGASA and Malaybalay CDRRMO alerts. A weather forecast cannot establish river safety.</td>
                        </tr>
                        <tr>
                          <th scope="row">Traversed Barangays</th>
                          <td>
                            {selectedEntity.waterway.traversedBarangays.join(
                              ", ",
                            )}
                          </td>
                        </tr>
                        <tr>
                          <th scope="row">UP Project NOAH Advisory</th>
                          <td>{selectedEntity.waterway.noahAdvisory}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {selectedEntity.kind === "establishment" && (
                <>
                  <p>{selectedEntity.establishment.description}</p>
                  <div className="popout-table-wrap">
                    <table className="popout-structured-table">
                      <tbody>
                        <tr>
                          <th scope="row">Facility Name</th>
                          <td>{selectedEntity.establishment.name}</td>
                        </tr>
                        <tr>
                          <th scope="row">Category</th>
                          <td>{selectedEntity.establishment.category}</td>
                        </tr>
                        <tr>
                          <th scope="row">Barangay</th>
                          <td>
                            Barangay {selectedEntity.establishment.barangayName}{" "}
                            (PSGC {selectedEntity.establishment.barangayCode})
                          </td>
                        </tr>
                        <tr><th scope="row">Map location</th><td>Approximate reference only; confirm the destination before travel.</td></tr>
                        {selectedEntity.establishment.contact && (
                          <tr>
                            <th scope="row">Published Contact</th>
                            <td>{selectedEntity.establishment.contact}</td>
                          </tr>
                        )}
                        <tr>
                          <th scope="row">Source Reference</th>
                          <td>
                            <a
                              href={selectedEntity.establishment.sourceUrl}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {selectedEntity.establishment.sourceLabel}{" "}
                              <ExternalLink aria-hidden="true" />
                            </a>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {(selectedEntity.kind === "barangay" ||
                selectedEntity.kind === "floodzone") && (() => {
                const bCode =
                  selectedEntity.kind === "barangay"
                    ? selectedEntity.barangay.code
                    : selectedEntity.barangayCode;
                const bProfile = barangayMicrosites.find(
                  (b) => b.code === bCode,
                );
                const stat100 = floodStatsFile?.scenarios["100yr"]?.[bCode];
                const stat5 = floodStatsFile?.scenarios["5yr"]?.[bCode];

                return (
                  <>
                    <div className="popout-table-wrap">
                      <table className="popout-structured-table">
                        <tbody>
                          <tr>
                            <th scope="row">Barangay & PSGC</th>
                            <td>
                              Barangay{" "}
                              {bProfile?.name ??
                                (selectedEntity.kind === "floodzone"
                                  ? selectedEntity.barangayName
                                  : "")}{" "}
                              (PSGC {bCode})
                            </td>
                          </tr>
                          {bProfile && (
                            <>
                              <tr>
                                <th scope="row">Punong Barangay (DILG)</th>
                                <td>{bProfile.punongBarangay}</td>
                              </tr>
                              <tr>
                                <th scope="row">2024 POPCEN Population</th>
                                <td>
                                  {bProfile.population.toLocaleString("en-PH")}{" "}
                                  residents ({bProfile.classification})
                                </td>
                              </tr>
                            </>
                          )}
                          {stat100 && (
                            <tr>
                              <th scope="row">
                                UP NOAH 100-Year Flood Hazard
                              </th>
                              <td>
                                <strong>
                                  {stat100.exposedKm2} km² (
                                  {stat100.exposedShare}% of {stat100.areaKm2}{" "}
                                  km²)
                                </strong>{" "}
                                — Low (0–0.5m): {stat100.low} km², Medium
                                (0.5–1.5m): {stat100.medium} km², High
                                (&gt;1.5m): {stat100.high} km²
                              </td>
                            </tr>
                          )}
                          {stat5 && (
                            <tr>
                              <th scope="row">UP NOAH 5-Year Flood Hazard</th>
                              <td>
                                <strong>
                                  {stat5.exposedKm2} km² ({stat5.exposedShare}
                                  %)
                                </strong>{" "}
                                — Low: {stat5.low} km², Medium: {stat5.medium}{" "}
                                km², High: {stat5.high} km²
                              </td>
                            </tr>
                          )}
                          <tr>
                            <th scope="row">
                              Selected Date ({currentHydroSnapshot.date})
                            </th>
                            <td>
                              {currentHydroSnapshot.rainfallMm === null
                                ? "Weather model unavailable"
                                : `${currentHydroSnapshot.rainfallMm} mm modelled daily rainfall`}
                              {" · No verified river gauge reading"}
                            </td>
                          </tr>
                          <tr>
                            <th scope="row">Official Sources</th>
                            <td>
                              <a
                                href="https://noah.up.edu.ph/"
                                target="_blank"
                                rel="noreferrer"
                              >
                                UP Project NOAH (noah.up.edu.ph){" "}
                                <ExternalLink aria-hidden="true" />
                              </a>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                    {bProfile && (
                      <div className="noah-popout-actions">
                        <Link
                          className="button primary"
                          to={`/barangays/${bProfile.slug}`}
                          onClick={() => setSelectedEntity(null)}
                        >
                          Open Barangay {bProfile.name} Profile{" "}
                          <ArrowRight aria-hidden="true" />
                        </Link>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
