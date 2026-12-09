import { type FC, useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import type { RootState, AppDispatch } from '../store';
import { toggleLikeThunk } from '../store/slices/productionTypesSlice';
import { getCurrentFeed, getFeedDetails, getNextFeed, type FeedItem } from '../api/feed';
import { DEFAULT_VIDEO_URL, getAssetUrl } from '../utils/assets';

export const ProductionTypesFeedPage: FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const isAuth = useSelector((state: RootState) => state.user.isAuth);
  const [currentItem, setCurrentItem] = useState<FeedItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const version = useRef(0);

  useEffect(() => {
    const requestVersion = ++version.current;
    busy.current = true; setLoading(true); setError(null); setCurrentItem(null);
    const request = id ? getFeedDetails(Number(id), isAuth) : getCurrentFeed(isAuth);
    request.then(item => { if (version.current === requestVersion) setCurrentItem(item); })
      .catch(() => { if (version.current === requestVersion) setError('Не удалось загрузить ленту. Проверьте бэкенд и Redis.'); })
      .finally(() => { if (version.current === requestVersion) { busy.current = false; setLoading(false); } });
    return () => { version.current++; busy.current = false; };
  }, [id, isAuth]);

  const handleNext = async () => {
    if (!currentItem || busy.current) return;
    if (id) { navigate('/production_types/feed'); return; }
    busy.current = true; setLoading(true); setError(null);
    const requestVersion = version.current;
    try {
      const next = await getNextFeed(currentItem, isAuth);
      if (version.current === requestVersion) setCurrentItem(next);
    } catch { if (version.current === requestVersion) setError('Не удалось получить следующую карточку. Повторите попытку.'); }
    finally { if (version.current === requestVersion) { busy.current = false; setLoading(false); } }
  };

  const handleLike = async () => {
    if (isAuth !== 1 || !currentItem || busy.current) return;
    const cardId = currentItem.production_id;
    const action = currentItem.is_liked === 1 ? 0 : 1;
    busy.current = true;
    const requestVersion = version.current;
    try {
      await dispatch(toggleLikeThunk({ id: cardId, action })).unwrap();
      if (version.current === requestVersion) setCurrentItem(item => item?.production_id === cardId
        ? { ...item, is_liked: action, likes_count: item.likes_count + (action === 1 ? 1 : -1) } : item);
    } catch { if (version.current === requestVersion) setError('Не удалось изменить лайк.'); }
    finally { if (version.current === requestVersion) busy.current = false; }
  };

  if (!currentItem) return <div className="content-area feed-screen" style={{ color: 'white', padding: 20 }}>
    {loading ? 'Загрузка ленты…' : error ?? 'Нет карточек'}
    {!loading && <button onClick={() => window.location.reload()}>ПОВТОРИТЬ</button>}
  </div>;

  const videoSrc = currentItem.video_url ? getAssetUrl(currentItem.video_url) : DEFAULT_VIDEO_URL;

  return (
    <div className="content-area feed-screen">
      <video
        key={currentItem.production_id}
        className="feed-video"
        src={videoSrc}
        autoPlay
        loop
        muted
        playsInline
        onError={(e) => {
          if (!e.currentTarget.src.endsWith(DEFAULT_VIDEO_URL)) e.currentTarget.src = DEFAULT_VIDEO_URL;
        }}
      />
      <div className="feed-overlay">
        <div className="feed-top">
          <h2 className="feed-title">{currentItem.craft_title}</h2>
          {error && <div className="feed-position" role="alert">{error}</div>}
        </div>
        <div className="feed-right">
          <div
            className="feed-like-clean"
            style={{ cursor: isAuth === 1 ? 'pointer' : 'default' }}
            onClick={handleLike}
          >
            <span
              className="feed-like-icon"
              style={{
                color: isAuth === 1 && currentItem.is_liked === 1 ? '#cd0b0b' : '#ffffff',
              }}
            >
              ♥
            </span>
            <span className="feed-like-count">{currentItem.likes_count}</span>
          </div>
          <button type="button" onClick={handleNext} disabled={loading} className="feed-btn">
            ▼
          </button>
        </div>
        <input type="checkbox" id="feed-expand" className="feed-expand-checkbox" hidden />
        <div className="feed-info">
          <p className="feed-desc">{currentItem.description}</p>
          <div className="feed-param-norma">
            Норма: <strong>{currentItem.production_output_rate} шт</strong>
          </div>
          <div className="feed-row-bottom">
            <label htmlFor="feed-expand" className="feed-more-label">
              <span className="feed-more-open">Ещё</span>
              <span className="feed-more-close">Свернуть</span>
            </label>
            <div className="feed-param-brak">
              Брак: <strong>{currentItem.defect_waste_quantity} кг</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
