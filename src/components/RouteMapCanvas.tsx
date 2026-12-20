import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import * as polyline from '@mapbox/polyline';
import type { Activity } from '../types';
import { hasRoute } from '../core/routeFallback';
import { splitRouteAtGaps } from '../core/routeGeometry';
import { MAPBOX_TOKEN } from '../config';
import { useLocale } from '../hooks/useLocale';
import './RouteMap.css';

export interface RouteMapProps {
  activities: Activity[];
  selectedActivity?: Activity | null;
  dark?: boolean;
  onClearSelection?: () => void;
}

const routeCache = new WeakMap<
  Activity,
  {
    type: 'Feature';
    properties: { type: string };
    geometry: { type: 'LineString'; coordinates: number[][] };
  }[]
>();

export function RouteMapCanvas({
  activities,
  selectedActivity,
  dark,
  onClearSelection,
}: RouteMapProps) {
  const { locale } = useLocale();
  const zh = locale === 'zh';
  const panelRef = useRef<HTMLElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | maplibregl.Map | null>(null);
  const styleReadyRef = useRef(false);
  const cameraRef = useRef<{
    center: [number, number];
    zoom: number;
    bearing: number;
    pitch: number;
  } | null>(null);
  const fittedRef = useRef<unknown>(null);
  const [provider, setProvider] = useState(MAPBOX_TOKEN ? 'mapbox' : 'carto');
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading'
  );
  const [retry, setRetry] = useState(0);
  const style =
    provider === 'mapbox'
      ? `mapbox://styles/mapbox/${dark === false ? 'light' : 'dark'}-v11`
      : `https://basemaps.cartocdn.com/gl/${dark === false ? 'positron' : 'dark-matter'}-gl-style/style.json`;

  const displayActivity =
    selectedActivity && hasRoute(selectedActivity) ? selectedActivity : null;

  const hasLargeGap = useMemo(() => {
    if (!displayActivity?.summary_polyline) return false;
    const coordinates = polyline
      .decode(displayActivity.summary_polyline)
      .map(([lat, lng]): [number, number] => [lng, lat]);
    return splitRouteAtGaps(coordinates).length > 1;
  }, [displayActivity]);

  const routes = useMemo(() => {
    const items = selectedActivity
      ? displayActivity
        ? [displayActivity]
        : []
      : activities;
    return items.flatMap((activity) => {
      const cached = routeCache.get(activity);
      if (cached) return cached;
      if (!activity.summary_polyline) return [];
      try {
        const coordinates = polyline
          .decode(activity.summary_polyline)
          .map(([lat, lng]): [number, number] => [lng, lat])
          .filter(
            ([lng, lat]) =>
              Number.isFinite(lng) &&
              Number.isFinite(lat) &&
              Math.abs(lng) <= 180 &&
              Math.abs(lat) <= 90
          );
        if (coordinates.length < 2) return [];
        const features = splitRouteAtGaps(coordinates)
          .filter((segment) => segment.length >= 2)
          .map((segment) => ({
            type: 'Feature' as const,
            properties: { type: activity.type },
            geometry: { type: 'LineString' as const, coordinates: segment },
          }));
        routeCache.set(activity, features);
        return features;
      } catch {
        return [];
      }
    });
  }, [activities, selectedActivity, displayActivity]);

  const routeBounds = useMemo(() => {
    const bounds = new mapboxgl.LngLatBounds();
    for (const route of routes) {
      for (const coord of route.geometry.coordinates)
        bounds.extend(coord as [number, number]);
    }
    return bounds.isEmpty()
      ? null
      : ([
          [bounds.getWest(), bounds.getSouth()],
          [bounds.getEast(), bounds.getNorth()],
        ] as [[number, number], [number, number]]);
  }, [routes]);

  const fitRoutes = useCallback(() => {
    const map = mapRef.current;
    if (!map || !routeBounds) return;
    map.fitBounds(routeBounds, {
      padding: { top: 35, bottom: 35, left: 35, right: 65 },
      maxZoom: selectedActivity ? 16 : 13,
      duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 0
        : 500,
    });
  }, [routeBounds, selectedActivity]);

  const drawRoutes = useCallback(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    const data = { type: 'FeatureCollection' as const, features: routes };
    const source =
      map instanceof mapboxgl.Map
        ? map.getSource<mapboxgl.GeoJSONSource>('routes')
        : map.getSource<maplibregl.GeoJSONSource>('routes');
    if (source) source.setData(data);
    else {
      map.addSource('routes', { type: 'geojson', data });
      map.addLayer({
        id: 'routes',
        type: 'line',
        source: 'routes',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': [
            'match',
            ['get', 'type'],
            'Run',
            '#f97316',
            'Ride',
            '#3b82f6',
            '#4dd2ff',
          ],
        },
      });
    }
    if (map instanceof mapboxgl.Map) {
      map.setPaintProperty('routes', 'line-width', selectedActivity ? 3.5 : 2);
      map.setPaintProperty(
        'routes',
        'line-opacity',
        selectedActivity ? 1 : 0.7
      );
    } else {
      map.setPaintProperty('routes', 'line-width', selectedActivity ? 3.5 : 2);
      map.setPaintProperty(
        'routes',
        'line-opacity',
        selectedActivity ? 1 : 0.7
      );
    }
    if (fittedRef.current !== routes) {
      fittedRef.current = routes;
      fitRoutes();
    }
  }, [routes, selectedActivity, fitRoutes]);

  useEffect(() => {
    if (!containerRef.current || !panelRef.current) return;
    if (provider === 'carto') maplibregl.setWorkerUrl(maplibreWorkerUrl);
    const locale: Record<string, string> = zh
      ? {
          'Map.Title': '跑步路线地图',
          'NavigationControl.ZoomIn': '放大',
          'NavigationControl.ZoomOut': '缩小',
          'NavigationControl.ResetBearing': '恢复朝北',
          'FullscreenControl.Enter': '全屏查看',
          'FullscreenControl.Exit': '退出全屏',
          'AttributionControl.ToggleAttribution': '地图来源',
        }
      : {};
    const options = {
      container: containerRef.current,
      style: { version: 8 as const, sources: {}, layers: [] },
      center: [121.4, 31.2] as [number, number],
      zoom: 10,
      ...cameraRef.current,
      locale,
    };
    const map =
      provider === 'mapbox'
        ? new mapboxgl.Map({
            ...options,
            accessToken: MAPBOX_TOKEN,
            language: zh ? 'zh-Hans' : 'en',
          })
        : new maplibregl.Map(options);
    mapRef.current = map;
    fittedRef.current = null;
    if (map instanceof mapboxgl.Map) {
      map.addControl(new mapboxgl.NavigationControl(), 'top-right');
      map.addControl(
        new mapboxgl.FullscreenControl({ container: panelRef.current }),
        'top-right'
      );
      map.addControl(
        new mapboxgl.ScaleControl({ unit: 'metric', maxWidth: 90 }),
        'bottom-left'
      );
    } else {
      map.addControl(new maplibregl.NavigationControl(), 'top-right');
      map.addControl(
        new maplibregl.FullscreenControl({ container: panelRef.current }),
        'top-right'
      );
      map.addControl(
        new maplibregl.ScaleControl({ unit: 'metric', maxWidth: 90 }),
        'bottom-left'
      );
    }
    const observer = new ResizeObserver(() => map.resize());
    observer.observe(containerRef.current);
    return () => {
      cameraRef.current = {
        center: [map.getCenter().lng, map.getCenter().lat],
        zoom: map.getZoom(),
        bearing: map.getBearing(),
        pitch: map.getPitch(),
      };
      observer.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, [zh, provider]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    let failed = false;
    const onError = (event: {
      error: { message: string; status?: number };
    }) => {
      console.error('Map error:', event.error);
      const code = event.error.status;
      if (provider === 'mapbox' && (code === 401 || code === 403)) {
        setProvider('carto');
      } else {
        failed = true;
        setStatus('error');
      }
    };
    const onIdle = () => {
      if (!failed && styleReadyRef.current && map.isStyleLoaded())
        setStatus('ready');
    };
    const onLoading = () => setStatus('loading');
    if (map instanceof mapboxgl.Map) {
      map.on('error', onError);
      map.on('idle', onIdle);
      map.once('styledataloading', onLoading);
    } else {
      map.on('error', onError);
      map.on('idle', onIdle);
      map.once('styledataloading', onLoading);
    }
    styleReadyRef.current = false;
    if (map instanceof mapboxgl.Map) {
      map.setStyle(style, {
        diff: false,
        localFontFamily: undefined,
        localIdeographFontFamily: 'sans-serif',
      });
    } else {
      map.setStyle(style, {
        diff: false,
        localIdeographFontFamily: 'sans-serif',
      });
    }
    const timer = window.setTimeout(() => {
      if (!map.isStyleLoaded()) setStatus('error');
    }, 15000);
    return () => {
      window.clearTimeout(timer);
      if (map instanceof mapboxgl.Map) {
        map.off('error', onError);
        map.off('idle', onIdle);
        map.off('styledataloading', onLoading);
      } else {
        map.off('error', onError);
        map.off('idle', onIdle);
        map.off('styledataloading', onLoading);
      }
    };
  }, [style, provider, retry, zh]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const onStyleLoad = () => {
      styleReadyRef.current = true;
      drawRoutes();
    };
    if (map instanceof mapboxgl.Map) map.on('style.load', onStyleLoad);
    else map.on('style.load', onStyleLoad);
    drawRoutes();
    return () => {
      if (map instanceof mapboxgl.Map) map.off('style.load', onStyleLoad);
      else map.off('style.load', onStyleLoad);
    };
  }, [drawRoutes, style, retry, zh]);

  useEffect(() => {
    let wasFullscreen = document.fullscreenElement === panelRef.current;
    let frame = 0;
    const onFullscreen = () => {
      const isFullscreen = document.fullscreenElement === panelRef.current;
      if (isFullscreen || wasFullscreen) {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          mapRef.current?.resize();
          fitRoutes();
        });
      }
      wasFullscreen = isFullscreen;
    };
    document.addEventListener('fullscreenchange', onFullscreen);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('fullscreenchange', onFullscreen);
    };
  }, [fitRoutes]);

  return (
    <section
      ref={panelRef}
      className="route-map"
      aria-label={zh ? '路线地图' : 'Route map'}
    >
      <div className="route-map-header">
        <div className="min-w-0">
          <h2 className="text-base font-semibold">
            {zh ? '路线地图' : 'Route map'}
          </h2>
          <p
            className="truncate text-xs text-[var(--color-muted)]"
            title={selectedActivity?.name}
          >
            {selectedActivity
              ? `${selectedActivity.name} · ${(selectedActivity.distance / 1000).toFixed(1)} km`
              : `${activities.filter(hasRoute).length.toLocaleString()} ${zh ? '条轨迹' : 'routes'}`}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          {selectedActivity && onClearSelection && (
            <button className="route-map-action" onClick={onClearSelection}>
              {zh ? '返回总览' : 'Overview'}
            </button>
          )}
          <button
            className="route-map-action"
            disabled={!routes.length}
            onClick={fitRoutes}
            title={zh ? '将所有当前轨迹完整放入视野' : 'Fit all current routes'}
          >
            {zh ? '定位轨迹' : 'Fit routes'}
          </button>
        </div>
      </div>
      {hasLargeGap && (
        <p
          role="status"
          className="px-4 pb-2 text-xs text-[var(--color-muted)]"
        >
          {zh
            ? '轨迹点间距超过 500 米，已断开显示。'
            : 'Route points more than 500 m apart are shown as separate segments.'}
        </p>
      )}
      <div className="route-map-body">
        <div ref={containerRef} className="h-full w-full" />
        {!routes.length && (
          <div className="route-map-empty" role="status">
            {zh
              ? selectedActivity
                ? '这次活动没有 GPS 轨迹'
                : '当前筛选没有 GPS 轨迹'
              : 'No GPS route available'}
          </div>
        )}
      </div>
      <div className="route-map-footer">
        <span role="status" aria-live="polite">
          {status === 'error'
            ? zh
              ? '底图加载失败，请重试'
              : 'Basemap failed to load'
            : status === 'loading'
              ? zh
                ? '正在加载地图…'
                : 'Loading map…'
              : provider === 'carto'
                ? zh
                  ? '备用底图 · CARTO'
                  : 'Alternative basemap · CARTO'
                : zh
                  ? '底图 · Mapbox'
                  : 'Basemap · Mapbox'}
        </span>
        {(status === 'error' || (provider === 'carto' && !!MAPBOX_TOKEN)) && (
          <button
            className="route-map-action"
            onClick={() => {
              setProvider(MAPBOX_TOKEN ? 'mapbox' : 'carto');
              setRetry((value) => value + 1);
            }}
          >
            {provider === 'carto' && MAPBOX_TOKEN
              ? zh
                ? '重试 Mapbox'
                : 'Retry Mapbox'
              : zh
                ? '重试'
                : 'Retry'}
          </button>
        )}
      </div>
    </section>
  );
}
