import { useQuery, type UseQueryOptions } from '@tanstack/react-query';
import { ApiClientError, apiFetch } from './client';
import { API_ENDPOINTS } from './endpoints';
import {
  DatasetSchema,
  DatasetsResponseSchema,
  DatasetSummarySchema,
  ElementsResponseSchema,
  HealthSchema,
  MapAvailabilitySchema,
  MapLegendSchema,
  MapsSummarySchema,
  MultiElementSampleResponseSchema,
  ObservationAbundancesResponseSchema,
  ObservationDetailSchema,
  ObservationLineFluxesResponseSchema,
  ObservationSpectraResponseSchema,
  PaginatedObservationsResponseSchema,
  PixelSampleSchema,
  RasterLayerDetailSchema,
  RasterLayersResponseSchema,
  SampleAllResponseSchema,
} from './schemas';
import type {
  Dataset,
  DatasetsResponse,
  DatasetSummary,
  ElementsResponse,
  HealthResponse,
  MapAvailability,
  MapLegend,
  MapsSummary,
  MultiElementSampleResponse,
  ObservationAbundancesResponse,
  ObservationDetail,
  ObservationLineFluxesResponse,
  ObservationSpectraResponse,
  ObservationsQueryParams,
  PaginatedObservationsResponse,
  PixelSample,
  RasterLayerDetail,
  RasterLayersResponse,
  SampleAllResponse,
  SpectraQueryParams,
} from '../types/api';

export function shouldRetrySafeGet(failureCount: number, error: unknown): boolean {
  if (failureCount >= 1) {
    return false;
  }
  if (error instanceof ApiClientError) {
    if (error.kind === 'validation_error' || error.kind === 'invalid_json') {
      return false;
    }
    if (error.kind === 'http_error' && error.status !== undefined && error.status < 500) {
      return false;
    }
  }
  return true;
}

export function useHealthQuery(
  options?: Omit<UseQueryOptions<HealthResponse, ApiClientError>, 'queryKey' | 'queryFn'>,
) {
  return useQuery<HealthResponse, ApiClientError>({
    queryKey: ['health'],
    queryFn: ({ signal }) => apiFetch(API_ENDPOINTS.health, HealthSchema, { signal }),
    staleTime: 15_000,
    ...options,
  });
}

export function useDatasetsQuery() {
  return useQuery<DatasetsResponse, ApiClientError>({
    queryKey: ['datasets'],
    queryFn: ({ signal }) => apiFetch(API_ENDPOINTS.datasets, DatasetsResponseSchema, { signal }),
    staleTime: 60_000,
  });
}

export function useDatasetQuery(datasetId: string | undefined) {
  return useQuery<Dataset, ApiClientError>({
    queryKey: ['dataset', datasetId],
    queryFn: ({ signal }) =>
      apiFetch(API_ENDPOINTS.datasetById(datasetId ?? ''), DatasetSchema, { signal }),
    enabled: Boolean(datasetId),
    staleTime: 60_000,
  });
}

export function useDatasetSummaryQuery(datasetId?: string) {
  return useQuery<DatasetSummary, ApiClientError>({
    queryKey: ['dataset-summary', datasetId ?? 'active'],
    queryFn: ({ signal }) =>
      apiFetch(API_ENDPOINTS.datasetSummary(datasetId), DatasetSummarySchema, { signal }),
    staleTime: 60_000,
  });
}

export function useElementsQuery() {
  return useQuery<ElementsResponse, ApiClientError>({
    queryKey: ['elements'],
    queryFn: ({ signal }) => apiFetch(API_ENDPOINTS.elements, ElementsResponseSchema, { signal }),
    staleTime: 60_000,
  });
}

export function useObservationsQuery(params: ObservationsQueryParams = {}) {
  return useQuery<PaginatedObservationsResponse, ApiClientError>({
    queryKey: ['observations', params],
    queryFn: ({ signal }) =>
      apiFetch(API_ENDPOINTS.observations(params), PaginatedObservationsResponseSchema, { signal }),
    staleTime: 30_000,
  });
}

export function useObservationDetailQuery(observationId: string | undefined) {
  return useQuery<ObservationDetail, ApiClientError>({
    queryKey: ['observation-detail', observationId],
    queryFn: ({ signal }) =>
      apiFetch(API_ENDPOINTS.observationDetail(observationId ?? ''), ObservationDetailSchema, {
        signal,
      }),
    enabled: Boolean(observationId),
    staleTime: 60_000,
  });
}

export function useObservationSpectraQuery(
  observationId: string | undefined,
  params: SpectraQueryParams = {},
) {
  return useQuery<ObservationSpectraResponse, ApiClientError>({
    queryKey: ['observation-spectra', observationId, params],
    queryFn: ({ signal }) =>
      apiFetch(
        API_ENDPOINTS.observationSpectra(observationId ?? '', params),
        ObservationSpectraResponseSchema,
        { signal },
      ),
    enabled: Boolean(observationId),
    staleTime: 60_000,
  });
}

export function useObservationAbundancesQuery(observationId: string | undefined) {
  return useQuery<ObservationAbundancesResponse, ApiClientError>({
    queryKey: ['observation-abundances', observationId],
    queryFn: ({ signal }) =>
      apiFetch(
        API_ENDPOINTS.observationAbundances(observationId ?? ''),
        ObservationAbundancesResponseSchema,
        { signal },
      ),
    enabled: Boolean(observationId),
    staleTime: 60_000,
  });
}

export function useObservationLineFluxesQuery(observationId: string | undefined) {
  return useQuery<ObservationLineFluxesResponse, ApiClientError>({
    queryKey: ['observation-line-fluxes', observationId],
    queryFn: ({ signal }) =>
      apiFetch(
        API_ENDPOINTS.observationLineFluxes(observationId ?? ''),
        ObservationLineFluxesResponseSchema,
        { signal },
      ),
    enabled: Boolean(observationId),
    staleTime: 60_000,
  });
}

export function useMapAvailabilityQuery() {
  return useQuery<MapAvailability, ApiClientError>({
    queryKey: ['map-availability'],
    queryFn: ({ signal }) =>
      apiFetch(API_ENDPOINTS.mapAvailability, MapAvailabilitySchema, { signal }),
    staleTime: 60_000,
  });
}

export function useMapsQuery() {
  return useQuery<RasterLayersResponse, ApiClientError>({
    queryKey: ['maps'],
    queryFn: ({ signal }) => apiFetch(API_ENDPOINTS.maps, RasterLayersResponseSchema, { signal }),
    staleTime: 60_000,
  });
}

export function useMapsSummaryQuery() {
  return useQuery<MapsSummary, ApiClientError>({
    queryKey: ['maps-summary'],
    queryFn: ({ signal }) => apiFetch(API_ENDPOINTS.mapsSummary, MapsSummarySchema, { signal }),
    staleTime: 60_000,
  });
}

export function useMapDetailQuery(mapId: string | undefined) {
  return useQuery<RasterLayerDetail, ApiClientError>({
    queryKey: ['map-detail', mapId],
    queryFn: ({ signal }) =>
      apiFetch(API_ENDPOINTS.mapDetail(mapId ?? ''), RasterLayerDetailSchema, { signal }),
    enabled: Boolean(mapId),
    staleTime: 60_000,
  });
}

export function useMapLegendQuery(mapId: string | undefined) {
  return useQuery<MapLegend, ApiClientError>({
    queryKey: ['map-legend', mapId],
    queryFn: ({ signal }) =>
      apiFetch(API_ENDPOINTS.mapLegend(mapId ?? ''), MapLegendSchema, { signal }),
    enabled: Boolean(mapId),
    staleTime: 60_000,
  });
}

export function useSampleMapQuery(
  mapId: string | undefined,
  coords: { latitude: number; longitude: number } | null,
) {
  return useQuery<PixelSample, ApiClientError>({
    queryKey: ['map-sample', mapId, coords?.latitude, coords?.longitude],
    queryFn: ({ signal }) =>
      apiFetch(
        API_ENDPOINTS.mapSample(mapId ?? '', coords?.latitude ?? 0, coords?.longitude ?? 0),
        PixelSampleSchema,
        { signal },
      ),
    enabled: Boolean(mapId && coords !== null),
    staleTime: 10_000,
  });
}

export function useSampleAllMapsQuery(
  coords: { latitude: number; longitude: number } | null,
  enabled: boolean,
) {
  return useQuery<SampleAllResponse, ApiClientError>({
    queryKey: ['maps-sample-all', coords?.latitude, coords?.longitude],
    queryFn: ({ signal }) =>
      apiFetch(
        API_ENDPOINTS.mapsSampleAll(coords?.latitude ?? 0, coords?.longitude ?? 0),
        SampleAllResponseSchema,
        { signal },
      ),
    enabled: Boolean(enabled && coords !== null),
    staleTime: 10_000,
  });
}

export function useSampleElementsQuery(
  coords: { latitude: number; longitude: number } | null,
  enabled: boolean,
  version = 'v1',
) {
  return useQuery<MultiElementSampleResponse, ApiClientError>({
    queryKey: ['maps-sample-elements', coords?.latitude, coords?.longitude, version],
    queryFn: ({ signal }) =>
      apiFetch(
        API_ENDPOINTS.mapsSampleElements(coords?.latitude ?? 0, coords?.longitude ?? 0, version),
        MultiElementSampleResponseSchema,
        { signal },
      ),
    enabled: Boolean(enabled && coords !== null),
    staleTime: 10_000,
  });
}
