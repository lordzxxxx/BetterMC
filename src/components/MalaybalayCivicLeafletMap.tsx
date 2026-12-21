import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { Layers, RotateCcw } from "lucide-react";
import { barangayMicrosites } from "../barangayProfiles";

export type CivicMapDatum = {
  barangaySlug: string;
  barangayName: string;
  barangayCode: string;
  count: number;
  subtitle?: string;
};

type MalaybalayCivicLeafletMapProps = {
  mode: "projects" | "issues";
  data: CivicMapDatum[];
  selectedBarangaySlug: string | null;
  onSelectBarangay: (slug: string | null) => void;
  ariaLabel: string;
};

const MALAYBALAY_CENTER: [number, number] = [8.148, 125.155];
const MALAYBALAY_DEFAULT_ZOOM = 11;

const barangayByCode = new Map(barangayMicrosites.map((b) => [b.code, b]));

// Module-level cache so switching between /projects and /report renders instantaneously (0ms re-fetch)
let cachedBarangaysGeoJson: FeatureCollection | null = null;
let inflightBarangaysGeoJson: Promise<FeatureCollection> | null = null;

function loadBarangaysGeoJson(): Promise<FeatureCollection> {
  if (cachedBarangaysGeoJson) return Promise.resolve(cachedBarangaysGeoJson);
  if (!inflightBarangaysGeoJson) {
    inflightBarangaysGeoJson = fetch("/data/malaybalay-barangays.geojson")
      .then((res) => {
        if (!res.ok) throw new Error("Unable to load Malaybalay barangay boundaries.");
        return res.json() as Promise<FeatureCollection>;
      })
      .then((fc) => {
        cachedBarangaysGeoJson = fc;
        return fc;
      })
      .catch((err) => {
        inflightBarangaysGeoJson = null;
        throw err;
      });
  }
  return inflightBarangaysGeoJson;
}

function escapeTooltipHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getPolygonFillColor(count: number, maxCount: number, mode: "projects" | "issues"): string {
  if (count <= 0) return "#dbe7f7";
  const ratio = Math.min(1, count / Math.max(1, maxCount));
  if (mode === "issues") {
    if (ratio >= 0.7) return "#b91c1c";
    if (ratio >= 0.4) return "#d97706";
    return "#2563eb";
  }
  if (ratio >= 0.7) return "#123e9b";
  if (ratio >= 0.35) return "#2563eb";
  return "#60a5fa";
}

export function MalaybalayCivicLeafletMap({
  mode,
  data,
  selectedBarangaySlug,
  onSelectBarangay,
  ariaLabel,
}: MalaybalayCivicLeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const geoLayerRef = useRef<L.GeoJSON | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const boundsBySlugRef = useRef<Map<string, L.LatLngBounds>>(new Map());
  const onSelectRef = useRef(onSelectBarangay);

  const [geoJson, setGeoJson] = useState<FeatureCollection | null>(() => cachedBarangaysGeoJson);
  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    onSelectRef.current = onSelectBarangay;
  }, [onSelectBarangay]);

  const datumBySlug = useMemo(
    () => new Map(data.map((d) => [d.barangaySlug, d])),
    [data],
  );
  const maxCount = useMemo(
    () => data.reduce((max, item) => Math.max(max, item.count), 1),
    [data],
  );

  // Load 46-barangay GeoJSON boundaries once (cached across routes)
  useEffect(() => {
    if (geoJson) return;
    let cancelled = false;
    loadBarangaysGeoJson()
      .then((fc) => {
        if (!cancelled) setGeoJson(fc);
      })
      .catch(() => {
        if (!cancelled) setMapError("Interactive map boundaries could not be loaded.");
      });
    return () => {
      cancelled = true;
    };
  }, [geoJson]);

  // Initialize Leaflet instance once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: MALAYBALAY_CENTER,
      zoom: MALAYBALAY_DEFAULT_ZOOM,
      minZoom: 10,
      maxZoom: 16,
      zoomControl: true,
      scrollWheelZoom: false,
      attributionControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors · PSA PSGC Boundaries",
      maxZoom: 18,
    }).addTo(map);

    markerLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      geoLayerRef.current = null;
      markerLayerRef.current = null;
    };
  }, []);

  // Render / update barangay polygons and count pins whenever data or selection changes
  useEffect(() => {
    const map = mapRef.current;
    const markerLayer = markerLayerRef.current;
    if (!map || !markerLayer || !geoJson) return;

    if (geoLayerRef.current) {
      geoLayerRef.current.remove();
      geoLayerRef.current = null;
    }
    markerLayer.clearLayers();
    boundsBySlugRef.current.clear();

    const layer = L.geoJSON(geoJson, {
      style: (feature) => {
        const code = String(feature?.properties?.code ?? "");
        const profile = barangayByCode.get(code);
        const slug = profile?.slug ?? "";
        const item = datumBySlug.get(slug);
        const count = item?.count ?? 0;
        const isSelected = Boolean(selectedBarangaySlug && slug === selectedBarangaySlug);
        return {
          color: isSelected ? "#0b2459" : "#ffffff",
          weight: isSelected ? 3 : 1.3,
          fillColor: getPolygonFillColor(count, maxCount, mode),
          fillOpacity: isSelected ? 0.72 : count > 0 ? 0.48 : 0.22,
        };
      },
      onEachFeature: (feature: Feature<Geometry>, featureLayer: L.Layer) => {
        const code = String(feature.properties?.code ?? "");
        const profile = barangayByCode.get(code);
        if (!profile) return;
        const slug = profile.slug;
        const item = datumBySlug.get(slug);
        const count = item?.count ?? 0;
        const unitWord =
          mode === "projects"
            ? count === 1
              ? "project"
              : "projects"
            : count === 1
              ? "reported concern"
              : "reported concerns";

        const safeName = escapeTooltipHtml(profile.name);
        const safeSub = item?.subtitle ? escapeTooltipHtml(item.subtitle) : "";
        const tooltipHtml = `<strong>Barangay ${safeName}</strong><br/>${count} ${unitWord}${
          safeSub ? `<br/><span>${safeSub}</span>` : ""
        }`;

        if ("bindTooltip" in featureLayer && typeof featureLayer.bindTooltip === "function") {
          featureLayer.bindTooltip(tooltipHtml, {
            sticky: true,
            direction: "top",
            offset: [0, -6],
          });
        }

        if ("getBounds" in featureLayer && typeof featureLayer.getBounds === "function") {
          const bounds = (featureLayer as L.Polygon).getBounds();
          if (bounds.isValid()) {
            boundsBySlugRef.current.set(slug, bounds);
            if (count > 0) {
              const center = bounds.getCenter();
              const isSelected = slug === selectedBarangaySlug;
              const badgeIcon = L.divIcon({
                className: `civic-map-pin-wrap${isSelected ? " is-selected" : ""}`,
                html: `<span class="civic-map-pin is-${mode}${isSelected ? " is-selected" : ""}">${count}</span>`,
                iconSize: [28, 28],
                iconAnchor: [14, 14],
              });
              const marker = L.marker(center, {
                icon: badgeIcon,
                title: `Barangay ${profile.name}: ${count} ${unitWord}`,
                keyboard: true,
              });
              marker.bindTooltip(tooltipHtml, { direction: "top", offset: [0, -10] });
              marker.on("click", () => {
                onSelectRef.current(slug === selectedBarangaySlug ? null : slug);
              });
              marker.addTo(markerLayer);
            }
          }
        }

        featureLayer.on("click", () => {
          onSelectRef.current(slug === selectedBarangaySlug ? null : slug);
        });
      },
    }).addTo(map);

    geoLayerRef.current = layer;

    if (selectedBarangaySlug) {
      const targetBounds = boundsBySlugRef.current.get(selectedBarangaySlug);
      if (targetBounds && targetBounds.isValid()) {
        map.fitBounds(targetBounds, { padding: [34, 34], maxZoom: 13 });
      }
    }
  }, [geoJson, datumBySlug, maxCount, mode, selectedBarangaySlug]);

  const handleResetView = () => {
    onSelectBarangay(null);
    mapRef.current?.setView(MALAYBALAY_CENTER, MALAYBALAY_DEFAULT_ZOOM);
  };

  return (
    <div className="civic-map-shell">
      <div className="civic-map-toolbar">
        <div className="civic-map-legend" aria-label="Map legend">
          <span className="civic-map-legend-title">
            <Layers size={14} aria-hidden="true" />
            {mode === "projects" ? "Disclosed projects" : "Active concerns"}
          </span>
          <span className="civic-map-legend-chip">
            <i className={`civic-legend-dot is-${mode}-low`} />
            1–2
          </span>
          <span className="civic-map-legend-chip">
            <i className={`civic-legend-dot is-${mode}-mid`} />
            3–5
          </span>
          <span className="civic-map-legend-chip">
            <i className={`civic-legend-dot is-${mode}-high`} />
            6+
          </span>
        </div>

        <button
          type="button"
          className="civic-map-reset-btn"
          onClick={handleResetView}
        >
          <RotateCcw size={14} aria-hidden="true" />
          {selectedBarangaySlug ? "Show all 46 barangays" : "Reset map"}
        </button>
      </div>

      {mapError ? (
        <div className="civic-map-fallback" role="status">
          {mapError} Use the barangay search bar below to browse all 46 barangays.
        </div>
      ) : (
        <div
          ref={containerRef}
          className="civic-leaflet-canvas"
          role="region"
          aria-label={ariaLabel}
        />
      )}
    </div>
  );
}
