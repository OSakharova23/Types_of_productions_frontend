import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import type { RootState, AppDispatch } from '../store';
import type { IProductionType } from '../modules/production_types_mock';
import { cacheEmbeddings, type CachedEmbedding } from '../native/embeddingSlice';
import { cosineSimilarity } from '../native/math';

interface Props {
  items: IProductionType[];
  onResults: (scores: Record<number, number> | null) => void;
  onReset: () => void;
}

export function ProductionTypesImageSearch({ items, onResults, onReset }: Props) {
  const dispatch = useDispatch<AppDispatch>();
  const cache = useSelector((state: RootState) => state.productionTypesEmbeddings);
  const input = useRef<HTMLInputElement>(null);
  const worker = useRef<Worker | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [threshold, setThreshold] = useState(0.54);
  const [topK, setTopK] = useState(2);
  const [raw, setRaw] = useState<Record<number, number> | null>(null);

  useEffect(() => {
    if (!file) {
      setPreview('');
      return;
    }

    const url = URL.createObjectURL(file);
    setPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(
    () => () => {
      worker.current?.terminate();
      worker.current = null;
    },
    [],
  );

  useEffect(() => {
    if (!raw) {
      onResults(null);
      return;
    }
    const ranked = Object.entries(raw)
      .map(([id, cosine]) => [id, (cosine + 1) / 2] as const)
      .filter(([, score]) => score >= threshold)
      .sort((a, b) => b[1] - a[1])
      .slice(0, topK);
    onResults(Object.fromEntries(ranked));
  }, [raw, threshold, topK, onResults]);

  const search = () => {
    if (!file || busy) return;

    const candidates = items.filter(
      i =>
        i.description_en &&
        /^[ -~]{50,100}$/.test(i.description_en) &&
        /[A-Za-z]/.test(i.description_en),
    );

    if (!candidates.length) {
      setMessage('У отобранных услуг нет английских описаний');
      return;
    }

    const local = { ...cache };
    const missing = candidates
      .filter(i => local[i.production_id]?.description !== i.description_en)
      .map(i => ({ id: String(i.production_id), description: i.description_en! }));

    setBusy(true);
    setRaw(null);
    setMessage('');

    try {
      const w =
        worker.current ??
        new Worker(new URL('../native/search.worker.ts', import.meta.url), {
          type: 'module',
        });
      worker.current = w;

      const fail = (message: string) => {
        setBusy(false);
        setMessage(message);
        w.terminate();
        worker.current = null;
      };

      w.onerror = e => fail(e.message || 'Ошибка модели');

      w.onmessage = e => {
        const data = e.data;

        if (data.type === 'text') {
          const next = data.embeddings as Record<string, CachedEmbedding>;
          Object.assign(local, next);
          dispatch(cacheEmbeddings(next));
        }

        if (data.type === 'image') {
          try {
            setRaw(
              Object.fromEntries(
                candidates.map(i => [
                  i.production_id,
                  cosineSimilarity(data.vector, local[i.production_id].vector),
                ]),
              ),
            );
            setBusy(false);
            setMessage('');
          } catch (error) {
            fail(String(error));
          }
        }

        if (data.type === 'error') fail(data.message);
      };

      w.postMessage({ file, missing });
    } catch (error) {
      setBusy(false);
      setMessage(String(error));
    }
  };

  return (
    <section className="filter-form ai-search">
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={e => {
          setFile(e.target.files?.[0] ?? null);
          setRaw(null);
          setMessage('');
        }}
      />
      <div className="ai-search-row">
        {preview && <img className="ai-preview" src={preview} alt="Фото запроса" />}
        <button type="button" disabled={busy} onClick={() => input.current?.click()}>
          ВЫБРАТЬ ФОТО
        </button>
        <button type="button" disabled={!file || busy} onClick={search}>
          НАЙТИ ПО ФОТО
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setFile(null);
            setRaw(null);
            setMessage('');
            if (input.current) input.current.value = '';
            onReset();
          }}
        >
          СБРОСИТЬ
        </button>
        <div className="ai-search-settings">
          <label>
            Порог:{' '}
            <input
              type="number"
              min="0.4"
              max="0.9"
              step="0.01"
              value={threshold}
              onChange={e =>
                setThreshold(Math.max(0.4, Math.min(0.9, Number(e.target.value))))
              }
            />
          </label>
          <label>
            TopK:{' '}
            <select value={topK} onChange={e => setTopK(Number(e.target.value))}>
              <option>1</option>
              <option>2</option>
              <option>3</option>
              <option>4</option>
              <option>5</option>
            </select>
          </label>
        </div>
      </div>
      {message && (
        <p className="ai-message" role="status">
          {message}
        </p>
      )}
    </section>
  );
}