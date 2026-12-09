import { type FC, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import type { RootState, AppDispatch } from './store';
import { ProductionTypesTabBar } from './components/ProductionTypesTabBar';
import { getCurrentFeed } from './api/feed';
import { setAuth } from './store/slices/userSlice';

export const AppLayout: FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const isAuth = useSelector((state: RootState) => state.user.isAuth);
  useEffect(() => {
    let active = true;
    getCurrentFeed(isAuth).then(item => {
      if (active && Number(item.is_authenticated) !== isAuth) dispatch(setAuth(Number(item.is_authenticated)));
    }).catch(error => { if (active) console.error('Ошибка инициализации ленты:', error); });
    return () => { active = false; };
  }, [dispatch, isAuth]);
  return <div className="mobile-viewport"><Outlet /><ProductionTypesTabBar /></div>;
};
