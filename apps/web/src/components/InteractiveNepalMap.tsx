'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface CampusPin {
  id: string;
  slug: string;
  name: string;
  address: string;
  universityName: string;
  cityName: string;
  provinceName: string;
  latitude: number;
  longitude: number;
  offeringCount: number;
  hasHostel: boolean;
  accreditations: string[];
  distanceKm?: number;
}

interface Props {
  campuses: CampusPin[];
  selectedId: string | null;
  location: L.LatLngTuple | null;
  onSelect: (id: string) => void;
}

export function InteractiveNepalMap({ campuses, selectedId, location, onSelect }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const markers = useRef(new Map<string, L.Marker>());

  useEffect(() => {
    const instance = L.map(container.current!).setView([28.3, 84.1], 7);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      maxZoom: 19,
    }).addTo(instance);
    map.current = instance;
    return () => {
      instance.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = map.current!;
    const group = L.layerGroup().addTo(instance);
    const bounds = L.latLngBounds([]);
    const index = markers.current;
    for (const campus of campuses) {
      const point: L.LatLngTuple = [campus.latitude, campus.longitude];
      const popup = document.createElement('div');
      const name = document.createElement('strong');
      const details = document.createElement('p');
      const link = document.createElement('a');
      name.textContent = campus.name;
      details.textContent = [campus.address, campus.universityName].filter(Boolean).join(' · ');
      link.href = '/colleges/' + encodeURIComponent(campus.slug);
      link.textContent = 'View campus and courses';
      popup.append(name, details, link);

      const marker = L.marker(point, {
        title: campus.name,
        alt: campus.name,
        icon: L.divIcon({
          className: 'campus-map-pin',
          html: String(Number(campus.offeringCount) || 0),
          iconSize: [28, 28], iconAnchor: [14, 14],
        }),
      }).addTo(group).bindPopup(popup).on('click', () => onSelect(campus.id));
      marker.getElement()?.setAttribute('aria-label', campus.name);
      index.set(campus.id, marker);
      bounds.extend(point);
    }
    if (location) {
      L.circleMarker(location, { radius: 8, color: 'white', fillColor: '#172554', fillOpacity: 1 })
        .bindTooltip('Your location').addTo(group);
      instance.setView(location, 12);
    } else if (bounds.isValid()) {
      instance.fitBounds(bounds, { padding: [28, 28], maxZoom: 14 });
    }
    return () => {
      group.remove();
      index.clear();
    };
  }, [campuses, location, onSelect]);

  useEffect(() => {
    const marker = selectedId && markers.current.get(selectedId);
    if (!marker) return;
    map.current!.setView(marker.getLatLng(), 14);
    marker.openPopup();
    marker.setZIndexOffset(1000);
    marker.getElement()?.classList.add('campus-map-pin-selected');
    return () => {
      marker.setZIndexOffset(0);
      marker.getElement()?.classList.remove('campus-map-pin-selected');
    };
  }, [selectedId, campuses]);

  return <div ref={container} role="region" aria-label="Interactive map of colleges in Nepal"
    className="isolate h-[48vh] min-h-72 w-full rounded-2xl border border-slate-300 lg:h-[540px]" />;
}
