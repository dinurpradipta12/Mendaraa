import { useState } from 'react';
import { ExternalLink, Loader2, MapPin, Search } from 'lucide-react';

interface MapProps {
  venueName?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  mapsUrl?: string;
  zoom?: number;
  buttonLabel?: string;
  buttonColor?: string;
  mapProvider?: 'google' | 'osm';
  showFooter?: boolean;
}

interface MapSettingsPanelProps {
  props: Record<string, unknown>;
  onUpdateProps: (patch: Record<string, unknown>) => void;
}

interface NominatimResult {
  place_id: number;
  display_name: string;
  name?: string;
  lat: string;
  lon: string;
}

/**
 * Extracts latitude and longitude from Google Maps URLs or raw "lat, lng" strings.
 */
export function parseCoordinatesFromInput(raw: string): { lat: number; lng: number } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // 1. Raw coordinate pair: "-3.3462, 114.6195"
  const rawPair = trimmed.match(/^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/);
  if (rawPair) {
    const lat = Number(rawPair[1]);
    const lng = Number(rawPair[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
  }

  // 2. Google Maps "!3dLAT!4dLNG" (exact pin coordinates in place URLs)
  const bangMatch = trimmed.match(/!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/);
  if (bangMatch) {
    const lat = Number(bangMatch[1]);
    const lng = Number(bangMatch[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
  }

  // 3. Google Maps "@LAT,LNG,17z"
  const atMatch = trimmed.match(/@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/);
  if (atMatch) {
    const lat = Number(atMatch[1]);
    const lng = Number(atMatch[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
  }

  // 4. Query params "?q=LAT,LNG" or "ll=LAT,LNG" or "center=LAT,LNG"
  const qMatch = trimmed.match(/[?&](?:q|ll|center|query)=(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/i);
  if (qMatch) {
    const lat = Number(qMatch[1]);
    const lng = Number(qMatch[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
  }

  return null;
}

export function MapSettingsPanel({ props, onUpdateProps }: MapSettingsPanelProps) {
  const p = props as MapProps;
  const lat = Number.isFinite(Number(p.latitude)) ? Number(p.latitude) : -8.5069;
  const lng = Number.isFinite(Number(p.longitude)) ? Number(p.longitude) : 115.2625;
  const zoom = Number.isFinite(Number(p.zoom)) ? Number(p.zoom) : 15;
  const mapProvider = p.mapProvider === 'osm' ? 'osm' : 'google';
  const showFooter = p.showFooter !== false;

  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<NominatimResult[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleSearch = async () => {
    const q = query.trim();
    if (!q) return;
    setStatusMsg(null);

    // Fast path: pasted Google Maps URL or raw "lat, lng"
    const coords = parseCoordinatesFromInput(q);
    if (coords) {
      const isUrl = /^https?:\/\//i.test(q);
      onUpdateProps({
        latitude: Number(coords.lat.toFixed(6)),
        longitude: Number(coords.lng.toFixed(6)),
        mapsUrl: isUrl ? q : `https://maps.google.com/?q=${coords.lat},${coords.lng}`,
      });
      setResults([]);
      setStatusMsg(`Koordinat diterapkan: ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`);
      return;
    }

    setSearching(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=5&addressdetails=0&q=${encodeURIComponent(q)}`,
        {
          headers: { Accept: 'application/json' },
        }
      );
      if (!res.ok) throw new Error('Gagal mencari lokasi');
      const data = (await res.json()) as NominatimResult[];
      setResults(data);
      if (data.length === 0) {
        setStatusMsg('Lokasi tidak ditemukan. Coba nama kota/jalan atau tempel koordinat dari Google Maps.');
      }
    } catch {
      setStatusMsg('Pencarian gagal. Kamu tetap bisa tempel koordinat (-3.346, 114.619) atau link Google Maps.');
    } finally {
      setSearching(false);
    }
  };

  const applySearchResult = (item: NominatimResult) => {
    const nextLat = Number(Number(item.lat).toFixed(6));
    const nextLng = Number(Number(item.lon).toFixed(6));
    const parts = item.display_name.split(',').map((s) => s.trim());
    const shortName = item.name?.trim() || parts[0] || 'Venue';
    const shortAddr = parts.slice(1, 4).join(', ') || item.display_name;
    onUpdateProps({
      venueName: shortName,
      address: shortAddr,
      latitude: nextLat,
      longitude: nextLng,
      mapsUrl: `https://maps.google.com/?q=${nextLat},${nextLng}`,
    });
    setResults([]);
    setStatusMsg(`Lokasi dipilih: ${shortName}`);
  };

  return (
    <div className="space-y-2.5">
      {/* Quick Location Search or Paste Google Maps Link */}
      <div className="rounded-xl border border-stone-200 bg-stone-50/80 p-2.5">
        <div className="mb-1.5 flex items-center gap-1 text-[10.5px] font-semibold text-stone-700">
          <MapPin className="h-3 w-3 text-[#f05a1f]" />
          <span>Cari Lokasi / Tempel Link Google Maps</span>
        </div>
        <div className="flex gap-1.5">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleSearch();
              }
            }}
            placeholder="TreePark Hotel Banjarmasin / Link Maps"
            className="min-w-0 flex-1 rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs text-stone-900 placeholder:text-stone-400"
          />
          <button
            type="button"
            disabled={searching || !query.trim()}
            onClick={() => void handleSearch()}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#f05a1f] px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#d94a12] disabled:opacity-45"
          >
            {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            <span>Cari</span>
          </button>
        </div>

        {statusMsg && <p className="mt-1.5 text-[10px] text-stone-600">{statusMsg}</p>}

        {results.length > 0 && (
          <div className="mt-2 max-h-40 space-y-1 overflow-y-auto rounded-lg border border-stone-200 bg-white p-1">
            {results.map((item) => (
              <button
                key={item.place_id}
                type="button"
                onClick={() => applySearchResult(item)}
                className="flex w-full items-start gap-1.5 rounded-md px-2 py-1.5 text-left text-[11px] text-stone-700 transition hover:bg-orange-50 hover:text-stone-950"
              >
                <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-[#f05a1f]" />
                <span className="line-clamp-2 leading-snug">{item.display_name}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Venue Name & Address */}
      <label className="block text-[10.5px] font-medium text-stone-600">
        Nama Lokasi
        <input
          type="text"
          value={String(p.venueName ?? '')}
          onChange={(e) => onUpdateProps({ venueName: e.target.value })}
          placeholder="TreePark Hotel Banjarmasin"
          className="mt-0.5 w-full rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs text-stone-900"
        />
      </label>

      <label className="block text-[10.5px] font-medium text-stone-600">
        Alamat Singkat
        <input
          type="text"
          value={String(p.address ?? '')}
          onChange={(e) => onUpdateProps({ address: e.target.value })}
          placeholder="Jl. A. Yani No. 6.2, Banjarmasin"
          className="mt-0.5 w-full rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs text-stone-900"
        />
      </label>

      {/* Maps URL (auto-detect coordinates on paste) */}
      <label className="block text-[10.5px] font-medium text-stone-600">
        <span className="flex items-center justify-between">
          <span>Link Google Maps (Tombol Arah)</span>
          {typeof p.mapsUrl === 'string' && /^https?:\/\//i.test(p.mapsUrl) && (
            <a
              href={p.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 text-[10px] text-[#f05a1f] hover:underline"
            >
              Test <ExternalLink className="h-2.5 w-2.5" />
            </a>
          )}
        </span>
        <input
          type="url"
          value={String(p.mapsUrl ?? '')}
          onChange={(e) => {
            const val = e.target.value;
            const parsed = parseCoordinatesFromInput(val);
            if (parsed) {
              onUpdateProps({
                mapsUrl: val,
                latitude: Number(parsed.lat.toFixed(6)),
                longitude: Number(parsed.lng.toFixed(6)),
              });
            } else {
              onUpdateProps({ mapsUrl: val });
            }
          }}
          placeholder="https://maps.google.com/?q=-3.3462,114.6195"
          className="mt-0.5 w-full rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs text-stone-900"
        />
      </label>

      {/* Latitude & Longitude */}
      <div className="grid grid-cols-2 gap-2">
        <label className="text-[10.5px] font-medium text-stone-600">
          Latitude
          <input
            type="number"
            step="0.0001"
            value={lat}
            onChange={(e) => {
              const nextLat = Number(e.target.value);
              if (Number.isFinite(nextLat)) {
                onUpdateProps({
                  latitude: nextLat,
                  mapsUrl: `https://maps.google.com/?q=${nextLat},${lng}`,
                });
              }
            }}
            className="mt-0.5 w-full rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs tabular-nums text-stone-900"
          />
        </label>
        <label className="text-[10.5px] font-medium text-stone-600">
          Longitude
          <input
            type="number"
            step="0.0001"
            value={lng}
            onChange={(e) => {
              const nextLng = Number(e.target.value);
              if (Number.isFinite(nextLng)) {
                onUpdateProps({
                  longitude: nextLng,
                  mapsUrl: `https://maps.google.com/?q=${lat},${nextLng}`,
                });
              }
            }}
            className="mt-0.5 w-full rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs tabular-nums text-stone-900"
          />
        </label>
      </div>

      {/* Map Style & Zoom */}
      <div className="grid grid-cols-2 gap-2">
        <label className="text-[10.5px] font-medium text-stone-600">
          Tampilan Peta
          <select
            value={mapProvider}
            onChange={(e) => onUpdateProps({ mapProvider: e.target.value as 'google' | 'osm' })}
            className="mt-0.5 w-full rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs text-stone-900"
          >
            <option value="google">Google Maps</option>
            <option value="osm">OpenStreetMap</option>
          </select>
        </label>
        <label className="text-[10.5px] font-medium text-stone-600">
          Zoom Peta ({zoom})
          <input
            type="range"
            min={11}
            max={18}
            step={1}
            value={zoom}
            onChange={(e) => onUpdateProps({ zoom: Number(e.target.value) })}
            className="mt-2 w-full accent-[#f05a1f]"
          />
        </label>
      </div>

      {/* Footer toggle & Button label */}
      <label className="flex items-center justify-between text-[11px] text-stone-700">
        <span>Tampilkan Info & Tombol Arah</span>
        <input
          type="checkbox"
          checked={showFooter}
          onChange={(e) => onUpdateProps({ showFooter: e.target.checked })}
        />
      </label>

      {showFooter && (
        <div className="grid grid-cols-[1fr_auto] items-end gap-2">
          <label className="text-[10.5px] font-medium text-stone-600">
            Teks Tombol
            <input
              type="text"
              value={String(p.buttonLabel ?? 'Directions')}
              onChange={(e) => onUpdateProps({ buttonLabel: e.target.value })}
              placeholder="Buka Maps"
              className="mt-0.5 w-full rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs text-stone-900"
            />
          </label>
          <label className="text-[10.5px] font-medium text-stone-600">
            Warna
            <input
              type="color"
              value={String(p.buttonColor ?? '#8b6f47')}
              onChange={(e) => onUpdateProps({ buttonColor: e.target.value })}
              className="mt-0.5 block h-7 w-9 cursor-pointer rounded border border-stone-200 bg-white p-0.5"
            />
          </label>
        </div>
      )}
    </div>
  );
}
