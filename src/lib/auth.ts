// No authentication — single shared guest user for direct access
const GUEST_USER = {
  id: 'guest',
  username: 'guest',
  createdAt: new Date().toISOString(),
};

export const useAuthStore = {
  getState: () => ({ user: GUEST_USER }),
};

export const useAuth = () => {
  return {
    user: GUEST_USER,
    isAuthenticated: true,
    checkAuth: async () => true,
    logout: async () => {},
  };
};
