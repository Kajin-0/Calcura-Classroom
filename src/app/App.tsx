import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { AppRoutes } from './routes';
import { AuthSessionProvider } from '../features/auth/AuthSessionProvider';
import { getRouterBasename } from './routerBasename';

const router = createBrowserRouter([{ path: '*', element: <AppRoutes /> }], {
  basename: getRouterBasename(import.meta.env.BASE_URL),
});

export function App() {
  return (
    <AuthSessionProvider>
      <RouterProvider router={router} />
    </AuthSessionProvider>
  );
}
