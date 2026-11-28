import { IS_TAURI } from '../native/config';
import { type FC, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import type { RootState, AppDispatch } from '../store';
import { fetchProductionTypes, toggleLikeThunk } from '../store/slices/productionTypesSlice';
import { DEFAULT_VIDEO_URL, getAssetUrl } from '../utils/assets';

export const ProductionTypesFeedPage: FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();

  const { items, loading, error } = useSelector((state: RootState) => state.productionTypes);
  const isAuth = useSelector((state: RootState) => state.user.isAuth);

  const [currentItem, setCurrentItem] = useState<any>(null);

  useEffect(() => {
    if (IS_TAURI || items.length === 0) dispatch(fetchProductionTypes(undefined));
  }, [dispatch]);

  useEffect(() => {
    if (items.length === 0) { setCurrentItem(null); return; }
    if (items.length > 0) {
      if (!id) {
        setCurrentItem(items[0]);
      } else {
        const found = items.find((i: any) => String(i.production_id) === id);
        setCurrentItem(found || items[0]);
      }
    }
  }, [id, items]);

  const handleNext = () => {
    if (!currentItem) return;
    const currentIndex = items.findIndex((i: any) => i.production_id === currentItem.production_id);
    const nextItem = items[currentIndex + 1];
    navigate(`/production_types/feed/${nextItem ? nextItem.production_id : items[0].production_id}`);
  };

  const handleLike = () => {
    if (isAuth === 1 && currentItem) {
      dispatch(
        toggleLikeThunk({
          id: currentItem.production_id,
          action: currentItem.is_liked === 1 ? 0 : 1,
        })
      );
    }
  };

  const videoSrc = IS_TAURI
    ? (currentItem?.video_url_native || (currentItem?.video_url ? undefined : DEFAULT_VIDEO_URL))
    : (currentItem?.video_url ? getAssetUrl(currentItem.video_url) : DEFAULT_VIDEO_URL);
  const [failedVideo, setFailedVideo] = useState<string | null>(null);
  const videoKey = `${currentItem?.production_id}:${videoSrc}`;
  if (error) return <div className="content-area">{error}</div>;
  if (loading || !currentItem) {
    return <div className="feed-screen" style={{ background: '#000' }}></div>;
  }



  return (
    <div className="content-area feed-screen">
      <video
        key={videoKey}
        className="feed-video"
        src={videoSrc}
        preload="auto"
        autoPlay
        loop
        muted
        playsInline
        onError={(e) => {
          if (IS_TAURI) setFailedVideo(videoKey);
          else if (!e.currentTarget.src.endsWith(DEFAULT_VIDEO_URL)) e.currentTarget.src = DEFAULT_VIDEO_URL;
        }}
      />
      {IS_TAURI && (failedVideo === videoKey || !videoSrc) && <p role="alert" style={{ position: 'absolute', color: 'white', zIndex: 1 }}>Не удалось загрузить видео</p>}
      <div className="feed-overlay">
        <div className="feed-top">
          <h2 className="feed-title">{currentItem.craft_title}</h2>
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
          <button type="button" onClick={handleNext} className="feed-btn">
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