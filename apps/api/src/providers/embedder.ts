import path from 'node:path';
import { env } from '../config/env';

/**
 * Turns text into unit-length vectors whose dot product measures closeness in meaning. Queries and
 * passages are embedded differently (e5 models are trained with "query: " and "passage: "
 * prefixes), so say which a text is.
 */
export interface Embedder {
  /** Stored with every vector: a different model id means the vectors must be rebuilt. */
  readonly model: string;
  embed(texts: string[], kind: 'query' | 'passage'): Promise<Float32Array[]>;
  /** Loads the model ahead of the first call, where loading takes a while. */
  load?(): Promise<unknown>;
}

type Extractor = (texts: string[], options: { pooling: 'mean'; normalize: true }) => Promise<{ data: Float32Array; dims: number[] }>;

/** Texts per model call: larger batches pad every text to the longest one. */
const BATCH = 16;

/**
 * multilingual-e5-small (MIT, 384 dimensions, 100 languages including Bangla) run in this process
 * through ONNX Runtime on the CPU: a query takes a few milliseconds. Loaded on first use; the
 * first load downloads it into SEARCH_MODEL_DIR unless SEARCH_MODEL_DOWNLOAD is off.
 */
export class LocalEmbedder implements Embedder {
  readonly model = `${env.SEARCH_MODEL}@${env.SEARCH_MODEL_DTYPE}`;
  private extractor: Promise<Extractor> | null = null;

  /** Starts loading the model now (the API calls this at boot so the first search doesn't wait). */
  load(): Promise<Extractor> {
    this.extractor ??= (async () => {
      const transformers = await import('@huggingface/transformers');
      transformers.env.cacheDir = path.resolve(env.SEARCH_MODEL_DIR);
      transformers.env.allowRemoteModels = env.SEARCH_MODEL_DOWNLOAD;
      const pipe = await transformers.pipeline('feature-extraction', env.SEARCH_MODEL, { dtype: env.SEARCH_MODEL_DTYPE });
      return pipe as unknown as Extractor;
    })();
    // A failed load (no network, no model on disk) is retried on the next call.
    this.extractor.catch(() => (this.extractor = null));
    return this.extractor;
  }

  async embed(texts: string[], kind: 'query' | 'passage'): Promise<Float32Array[]> {
    const extract = await this.load();
    const out: Float32Array[] = [];
    for (let i = 0; i < texts.length; i += BATCH) {
      const batch = texts.slice(i, i + BATCH).map((text) => `${kind}: ${text}`);
      const { data, dims } = await extract(batch, { pooling: 'mean', normalize: true });
      const size = dims.at(-1)!;
      for (let row = 0; row < batch.length; row++) out.push(data.slice(row * size, (row + 1) * size));
    }
    return out;
  }
}
