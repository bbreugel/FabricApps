import {
  UserDataFunctions,
  type RayfinContext,
} from '@microsoft/fabric-user-data-functions';
import { Readable, Transform, Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { StringDecoder } from 'node:string_decoder';
import { createGunzip } from 'node:zlib';
import { SaxesParser } from 'saxes';

const udf = new UserDataFunctions();

type WorkPreference = 'home' | 'office' | 'either';

type OfficeReason =
  | 'meeting'
  | 'team-day'
  | 'workshop'
  | 'social'
  | 'no-particular-reason';

type CommuteBand = 'under-10' | '10-25' | '25-50' | 'over-50';

type AdviceRequest = {
  workPreference: WorkPreference;
  officeReason: OfficeReason;
  officeImportance: number;
  commuteBand: CommuteBand;
};

type AdviceBreakdown = {
  label: string;
  points: number;
  detail: string;
};

type AdviceResult =
  | {
      ok: true;
      traffic: TrafficSummary;
      weather: WeatherSummary | null;
      weatherNotice: string | null;
      decision: {
        score: number;
        recommendation: 'WORK_FROM_HOME' | 'CONSIDER_HOME' | 'GO_TO_OFFICE';
        breakdown: AdviceBreakdown[];
      };
    }
  | {
      ok: false;
      code:
        | 'INVALID_INPUT'
        | 'AUTHENTICATION_FAILED'
        | 'PROVIDER_REJECTED'
        | 'PROVIDER_TIMEOUT'
        | 'PROVIDER_UNAVAILABLE'
        | 'NO_TRAFFIC_DATA'
        | 'NO_WEATHER_DATA';
      message: string;
    };

type TrafficSummary = {
  measuredSites: number;
  speedReadings: number;
  lowSpeedSites: number;
  lowSpeedPercent: number;
  averageSpeedKph: number;
  measurementAgeMinutes: number;
  latestMeasurementAt: string;
};

type WeatherSummary = {
  bulletin: string;
  conditions: string[];
  temperaturesC: number[];
  filename: string;
};

class ProviderError extends Error {
  constructor(
    readonly code: Extract<AdviceResult, { ok: false }>['code'],
    message: string,
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}

udf.func(
  'getCommuteAdvice',
  async (
    request: AdviceRequest,
    ctx: RayfinContext,
  ): Promise<AdviceResult> => {
    const invalidMessage = validateRequest(request);
    if (invalidMessage) {
      return { ok: false, code: 'INVALID_INPUT', message: invalidMessage };
    }

    try {
      const [traffic, weatherResult] = await Promise.all([
        getNdwTraffic(),
        getOptionalKnmiForecast(ctx),
      ]);
      const breakdown = scoreAdvice(
        request,
        traffic,
        weatherResult.weather,
        weatherResult.notice,
      );
      const score = Math.max(
        0,
        Math.min(
          100,
          breakdown.reduce((total, item) => total + item.points, 0),
        ),
      );

      return {
        ok: true,
        traffic,
        weather: weatherResult.weather,
        weatherNotice: weatherResult.notice,
        decision: {
          score,
          recommendation:
            score >= 65
              ? 'WORK_FROM_HOME'
              : score >= 40
                ? 'CONSIDER_HOME'
                : 'GO_TO_OFFICE',
          breakdown,
        },
      };
    } catch (error) {
      if (error instanceof ProviderError) {
        return { ok: false, code: error.code, message: error.message };
      }

      return {
        ok: false,
        code: 'PROVIDER_UNAVAILABLE',
        message:
          'Live NDW traffic data could not be reached. Check the connection and try again.',
      };
    }
  },
  [],
);

function validateRequest(request: AdviceRequest): string | null {
  if (
    !request ||
    !['home', 'office', 'either'].includes(request.workPreference)
  ) {
    return 'Choose where you work best today.';
  }

  if (
    ![
      'meeting',
      'team-day',
      'workshop',
      'social',
      'no-particular-reason',
    ].includes(request.officeReason)
  ) {
    return 'Choose the reason for being in the office.';
  }

  if (
    !Number.isInteger(request.officeImportance) ||
    request.officeImportance < 1 ||
    request.officeImportance > 5
  ) {
    return 'Rate the importance of being in the office from 1 to 5.';
  }

  if (!['under-10', '10-25', '25-50', 'over-50'].includes(request.commuteBand)) {
    return 'Choose the approximate distance to your office.';
  }

  return null;
}

const NDW_FEED_URL =
  'https://opendata.ndw.nu/snelheden_en_intensiteiten_meetgegevens.xml.gz';
const MAX_COMPRESSED_FEED_BYTES = 5_000_000;
const MAX_UNCOMPRESSED_FEED_BYTES = 100_000_000;
const MAX_MEASUREMENT_AGE_MS = 60 * 60 * 1000;
const FRESH_MEASUREMENT_AGE_MS = 15 * 60 * 1000;
const LOW_SPEED_THRESHOLD_KPH = 30;

async function getNdwTraffic(): Promise<TrafficSummary> {
  const response = await fetchWithDeadline(
    NDW_FEED_URL,
    { headers: { Accept: 'application/gzip' } },
    'NDW Open Data',
    30_000,
  );
  if (!response.ok) throw providerResponseError(response.status, 'NDW Open Data');

  const contentLength = Number(response.headers.get('content-length'));
  if (
    Number.isFinite(contentLength) &&
    contentLength > MAX_COMPRESSED_FEED_BYTES
  ) {
    throw new ProviderError(
      'PROVIDER_REJECTED',
      'The NDW traffic feed is larger than expected. Try again later.',
    );
  }
  if (!response.body) {
    throw new ProviderError(
      'NO_TRAFFIC_DATA',
      'NDW returned an empty traffic feed. Try again later.',
    );
  }

  return parseNdwFeed(response.body);
}

type Measurement = {
  speeds: number[];
  timestamp: string | null;
};

async function parseNdwFeed(
  body: ReadableStream<Uint8Array>,
): Promise<TrafficSummary> {
  const parser = new SaxesParser({ xmlns: true });
  const decoder = new StringDecoder('utf8');
  const stack: string[] = [];
  let measurement: Measurement | null = null;
  let capturedText: {
    field: 'speed' | 'timestamp';
    value: string;
  } | null = null;
  let parserError: Error | null = null;
  let compressedBytes = 0;
  let uncompressedBytes = 0;
  let measuredSites = 0;
  let speedReadings = 0;
  let lowSpeedSites = 0;
  let totalSiteSpeed = 0;
  let latestMeasurementMs = 0;
  const now = Date.now();

  parser.on('error', (error) => {
    parserError = error;
  });
  parser.on('opentag', (tag) => {
    const name = tag.local ?? tag.name.split(':').at(-1) ?? tag.name;
    const parent = stack.at(-1);
    if (name === 'siteMeasurements') {
      measurement = { speeds: [], timestamp: null };
    } else if (
      name === 'speed' &&
      parent === 'averageVehicleSpeed' &&
      measurement
    ) {
      capturedText = { field: 'speed', value: '' };
    } else if (
      name === 'timeValue' &&
      parent === 'measurementTimeDefault' &&
      measurement
    ) {
      capturedText = { field: 'timestamp', value: '' };
    }
    stack.push(name);
  });
  parser.on('text', (text) => {
    if (capturedText) capturedText.value += text;
  });
  parser.on('closetag', (tag) => {
    const name = tag.local ?? tag.name.split(':').at(-1) ?? tag.name;
    if (capturedText && name === 'speed' && measurement) {
      const value = Number(capturedText.value.trim());
      if (
        capturedText.value.trim() &&
        Number.isFinite(value) &&
        value >= 0 &&
        value <= 255
      ) {
        measurement.speeds.push(value);
      }
      capturedText = null;
    } else if (capturedText && name === 'timeValue' && measurement) {
      measurement.timestamp = capturedText.value.trim();
      capturedText = null;
    }

    if (name === 'siteMeasurements' && measurement) {
      const measurementMs = Date.parse(measurement.timestamp ?? '');
      if (
        measurement.speeds.length > 0 &&
        Number.isFinite(measurementMs) &&
        measurementMs >= now - MAX_MEASUREMENT_AGE_MS &&
        measurementMs <= now + 5 * 60 * 1000
      ) {
        const averageSiteSpeed =
          measurement.speeds.reduce((sum, speed) => sum + speed, 0) /
          measurement.speeds.length;
        measuredSites += 1;
        speedReadings += measurement.speeds.length;
        totalSiteSpeed += averageSiteSpeed;
        if (averageSiteSpeed < LOW_SPEED_THRESHOLD_KPH) lowSpeedSites += 1;
        latestMeasurementMs = Math.max(latestMeasurementMs, measurementMs);
      }
      measurement = null;
    }
    stack.pop();
  });

  const compressedLimit = new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      compressedBytes += chunk.length;
      if (compressedBytes > MAX_COMPRESSED_FEED_BYTES) {
        callback(new Error('NDW compressed feed size limit exceeded'));
      } else {
        callback(null, chunk);
      }
    },
  });
  const uncompressedLimit = new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      uncompressedBytes += chunk.length;
      if (uncompressedBytes > MAX_UNCOMPRESSED_FEED_BYTES) {
        callback(new Error('NDW uncompressed feed size limit exceeded'));
      } else {
        callback(null, chunk);
      }
    },
  });
  const parserSink = new Writable({
    write(chunk: Buffer, _encoding, callback) {
      try {
        parser.write(decoder.write(chunk));
        callback(parserError);
      } catch (error) {
        callback(error instanceof Error ? error : new Error('Invalid XML'));
      }
    },
    final(callback) {
      try {
        parser.write(decoder.end());
        parser.close();
        callback(parserError);
      } catch (error) {
        callback(error instanceof Error ? error : new Error('Invalid XML'));
      }
    },
  });

  try {
    await pipeline(
      Readable.fromWeb(body),
      compressedLimit,
      createGunzip(),
      uncompressedLimit,
      parserSink,
    );
  } catch (error) {
    if (parserError) {
      throw new ProviderError(
        'PROVIDER_REJECTED',
        'NDW returned an unreadable traffic feed. Try again later.',
      );
    }
    if (error instanceof Error && error.message.includes('size limit')) {
      throw new ProviderError(
        'PROVIDER_REJECTED',
        'The NDW traffic feed is larger than expected. Try again later.',
      );
    }
    if (
      error instanceof Error &&
      (error.name === 'TimeoutError' || error.name === 'AbortError')
    ) {
      throw new ProviderError(
        'PROVIDER_TIMEOUT',
        'NDW Open Data took too long to respond. Try again in a moment.',
      );
    }
    throw new ProviderError(
      'PROVIDER_UNAVAILABLE',
      'NDW traffic data could not be downloaded. Try again later.',
    );
  }

  if (measuredSites === 0 || latestMeasurementMs === 0) {
    throw new ProviderError(
      'NO_TRAFFIC_DATA',
      'NDW has no valid speed measurements from the last hour. Try again later.',
    );
  }

  return {
    measuredSites,
    speedReadings,
    lowSpeedSites,
    lowSpeedPercent: Math.round((lowSpeedSites / measuredSites) * 1000) / 10,
    averageSpeedKph: Math.round((totalSiteSpeed / measuredSites) * 10) / 10,
    measurementAgeMinutes: Math.max(
      0,
      Math.round((now - latestMeasurementMs) / 60_000),
    ),
    latestMeasurementAt: new Date(latestMeasurementMs).toISOString(),
  };
}

async function getOptionalKnmiForecast(
  ctx: RayfinContext,
): Promise<{ weather: WeatherSummary | null; notice: string | null }> {
  let apiKey: string;
  try {
    apiKey = ctx.Secrets.KNMI_OPEN_DATA_API_KEY;
  } catch {
    return {
      weather: null,
      notice:
        'Add your KNMI Open Data key in Fabricator Secrets to include the national forecast.',
    };
  }

  if (!apiKey.trim()) {
    return {
      weather: null,
      notice:
        'Add your KNMI Open Data key in Fabricator Secrets to include the national forecast.',
    };
  }

  try {
    return { weather: await getKnmiForecast(apiKey), notice: null };
  } catch (error) {
    return {
      weather: null,
      notice:
        error instanceof ProviderError
          ? error.message
          : 'KNMI could not provide a forecast. The recommendation uses traffic and your workday details only.',
    };
  }
}

async function getKnmiForecast(apiKey: string): Promise<WeatherSummary> {
  const baseUrl =
    'https://api.dataplatform.knmi.nl/open-data/v1/datasets/short-term-weather-forecast/versions/1.0';
  const listUrl = new URL(`${baseUrl}/files`);
  listUrl.searchParams.set('maxKeys', '20');
  listUrl.searchParams.set('orderBy', 'created');
  listUrl.searchParams.set('sorting', 'desc');

  const listResult = await fetchJson(
    listUrl.toString(),
    { headers: { Authorization: apiKey } },
    'KNMI',
  );
  const files = asRecord(listResult)?.files;
  const textFile = Array.isArray(files)
    ? files
        .map(asRecord)
        .find(
          (file) =>
            typeof file?.filename === 'string' &&
            file.filename.toLowerCase().endsWith('.txt'),
        )
    : null;

  if (typeof textFile?.filename !== 'string') {
    throw new ProviderError(
      'NO_WEATHER_DATA',
      'KNMI has no current text forecast available. Try again later.',
    );
  }

  const fileName = textFile.filename;
  const downloadResult = await fetchJson(
    `${baseUrl}/files/${encodeURIComponent(fileName)}/url`,
    { headers: { Authorization: apiKey } },
    'KNMI',
  );
  const downloadUrl = asRecord(downloadResult)?.temporaryDownloadUrl;
  if (typeof downloadUrl !== 'string') {
    throw new ProviderError(
      'PROVIDER_REJECTED',
      'KNMI did not provide a forecast download link. Try again later.',
    );
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(downloadUrl);
  } catch {
    throw new ProviderError(
      'PROVIDER_REJECTED',
      'KNMI returned an invalid forecast link. Try again later.',
    );
  }
  if (parsedUrl.protocol !== 'https:') {
    throw new ProviderError(
      'PROVIDER_REJECTED',
      'KNMI returned an insecure forecast link. Try again later.',
    );
  }

  const response = await fetchWithDeadline(parsedUrl.toString(), {}, 'KNMI');
  if (!response.ok) {
    throw providerResponseError(response.status, 'KNMI');
  }

  const bulletin = (await readBoundedText(response, 50_000, 'KNMI'))
    .trim()
    .slice(0, 4_000);
  if (!bulletin) {
    throw new ProviderError(
      'NO_WEATHER_DATA',
      'The latest KNMI forecast is empty. Try again later.',
    );
  }

  return {
    bulletin,
    conditions: findConditions(bulletin),
    temperaturesC: findTemperatures(bulletin),
    filename: fileName,
  };
}

function findConditions(bulletin: string): string[] {
  const text = bulletin.toLocaleLowerCase();
  const conditions: string[] = [];
  const terms: [string, RegExp][] = [
    ['Snow or ice', /\b(sneeuw|ijzel|gladheid|sleet|snow|ice|black ice)\b/],
    ['Rain', /\b(regen|buien|rain|showers)\b/],
    ['Strong wind', /\b(storm|windstoten|harde wind|strong winds?|gales?)\b/],
    ['Cloud', /\b(bewolkt|wolken|cloudy|overcast)\b/],
    ['Sun', /\b(zonnig|zon|sunny|sunshine)\b/],
  ];

  for (const [label, pattern] of terms) {
    if (pattern.test(text)) conditions.push(label);
  }
  return conditions;
}

function findTemperatures(bulletin: string): number[] {
  const matches = bulletin.matchAll(/(-?\d{1,2})\s*°\s*C/gi);
  const values = new Set<number>();
  for (const match of matches) {
    const temperature = Number(match[1]);
    if (temperature >= -50 && temperature <= 60) values.add(temperature);
    if (values.size >= 6) break;
  }
  return [...values];
}

function scoreAdvice(
  request: AdviceRequest,
  traffic: TrafficSummary,
  weather: WeatherSummary | null,
  weatherNotice: string | null,
): AdviceBreakdown[] {
  const weatherText = weather?.bulletin.toLocaleLowerCase() ?? '';
  const severeWeather =
    /\b(sneeuw|ijzel|gladheid|black ice|freezing rain|code rood|code oranje)\b/.test(
      weatherText,
    );
  const unsettledWeather =
    /\b(regen|buien|windstoten|storm|rain|showers|gales?)\b/.test(weatherText);
  const weatherPoints = severeWeather ? 30 : unsettledWeather ? 15 : 0;
  const trafficIsFresh =
    traffic.measurementAgeMinutes * 60_000 <= FRESH_MEASUREMENT_AGE_MS;
  const trafficPoints = !trafficIsFresh
    ? 0
    : traffic.lowSpeedPercent >= 50
      ? 25
      : traffic.lowSpeedPercent >= 40
        ? 20
        : traffic.lowSpeedPercent >= 30
          ? 15
          : traffic.lowSpeedPercent >= 20
            ? 10
            : traffic.lowSpeedPercent >= 10
              ? 5
              : 0;
  const lowOfficeNeed =
    request.officeReason === 'no-particular-reason'
      ? 15 - request.officeImportance
      : request.officeReason === 'social'
        ? 8 - request.officeImportance
        : 0;
  const onsiteCommitment =
    request.officeReason === 'meeting' ||
    request.officeReason === 'workshop'
      ? -3 * request.officeImportance
      : request.officeReason === 'team-day'
        ? -2 * request.officeImportance
        : 0;
  const workPreferencePoints =
    request.workPreference === 'home'
      ? 10
      : request.workPreference === 'office'
        ? -25
        : 0;
  const commutePoints = {
    'under-10': 0,
    '10-25': 3,
    '25-50': 7,
    'over-50': 12,
  }[request.commuteBand];

  return [
    {
      label: 'Starting balance',
      points: 50,
      detail:
        'The home and office scores start even; today’s signals and your answers move the balance.',
    },
    {
      label: 'KNMI national weather',
      points: weatherPoints,
      detail: weather
        ? weatherPoints > 0
          ? `Risk terms found: ${weather.conditions.join(', ') || 'severe weather'}`
          : 'No high-risk weather terms detected in the national bulletin'
        : weatherNotice ?? 'The national forecast is unavailable.',
    },
    {
      label: 'NDW low-speed signal',
      points: trafficPoints,
      detail: trafficIsFresh
        ? `${traffic.lowSpeedPercent}% of ${traffic.measuredSites.toLocaleString()} monitored sites averaged under ${LOW_SPEED_THRESHOLD_KPH} km/h; this is a nationwide proxy, not road-type adjusted`
        : `The latest NDW reading is ${traffic.measurementAgeMinutes} minutes old, so traffic is not included in the score`,
    },
    {
      label: 'Need to be on-site',
      points: lowOfficeNeed + onsiteCommitment,
      detail: `Importance ${request.officeImportance}/5; ${request.officeReason.replaceAll('-', ' ')}`,
    },
    {
      label: 'Working from home',
      points: workPreferencePoints,
      detail:
        request.workPreference === 'either'
          ? 'You work about as well in either place'
          : request.workPreference === 'home'
            ? 'You work best from home today'
            : 'You work best at the office today',
    },
    {
      label: 'Commute distance',
      points: commutePoints,
      detail: {
        'under-10': 'Under 10 km; a shorter trip adds little commute weight',
        '10-25': '10–25 km; a modest commute adds a small homeward nudge',
        '25-50': '25–50 km; a longer commute adds a homeward nudge',
        'over-50': 'Over 50 km; the longest distance band adds more homeward weight',
      }[request.commuteBand],
    },
  ];
}

async function fetchJson(
  url: string,
  init: RequestInit,
  provider: string,
): Promise<unknown> {
  const response = await fetchWithDeadline(url, init, provider);
  if (!response.ok) throw providerResponseError(response.status, provider);
  const contentLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > 1_000_000) {
    throw new ProviderError(
      'PROVIDER_REJECTED',
      `${provider} returned data larger than expected. Try again later.`,
    );
  }
  const text = await readBoundedText(response, 1_000_000, provider);
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ProviderError(
      'PROVIDER_REJECTED',
      `${provider} returned an unreadable response. Try again later.`,
    );
  }
}

async function readBoundedText(
  response: Response,
  maxBytes: number,
  provider: string,
): Promise<string> {
  if (!response.body) {
    throw new ProviderError(
      'PROVIDER_REJECTED',
      `${provider} returned an empty response. Try again later.`,
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytesRead = 0;
  let text = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytesRead += value.byteLength;
    if (bytesRead > maxBytes) {
      await reader.cancel();
      throw new ProviderError(
        'PROVIDER_REJECTED',
        `${provider} returned data larger than expected. Try again later.`,
      );
    }
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
}

async function fetchWithDeadline(
  url: string,
  init: RequestInit,
  provider: string,
  timeoutMs = 12_000,
): Promise<Response> {
  try {
    return await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.name === 'TimeoutError' || error.name === 'AbortError')
    ) {
      throw new ProviderError(
        'PROVIDER_TIMEOUT',
        `${provider} took too long to respond. Try again in a moment.`,
      );
    }
    throw new ProviderError(
      'PROVIDER_UNAVAILABLE',
      `${provider} could not be reached. Check the connection and try again.`,
    );
  }
}

function providerResponseError(status: number, provider: string): ProviderError {
  if (status === 401 || status === 403) {
    return new ProviderError(
      'AUTHENTICATION_FAILED',
      `${provider} rejected its API key. Check that the key is valid and enabled for this API.`,
    );
  }
  if (status === 408 || status === 504) {
    return new ProviderError(
      'PROVIDER_TIMEOUT',
      `${provider} took too long to respond. Try again in a moment.`,
    );
  }
  if (status === 429 || status >= 500) {
    return new ProviderError(
      'PROVIDER_UNAVAILABLE',
      `${provider} is temporarily unavailable. Try again later.`,
    );
  }
  return new ProviderError(
    'PROVIDER_REJECTED',
    `${provider} could not complete the request. Try again later.`,
  );
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}
