import { useState, useCallback } from 'react';

const USERS_KEY = 'jediflow-users-v1';
const SESSION_KEY = 'jediflow-session-v1';

export function useAuth() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY)) || null; } catch { return null; }
  });

  const getUsers = () => {
    try { return JSON.parse(localStorage.getItem(USERS_KEY)) || []; } catch { return []; }
  };

  const register = useCallback((name, email, password) => {
    const users = getUsers();
    if (users.find(u => u.email === email)) return { error: 'Email already registered.' };
    const newUser = { id: Date.now().toString(), name, email, password, createdAt: new Date().toISOString() };
    localStorage.setItem(USERS_KEY, JSON.stringify([...users, newUser]));
    const session = { id: newUser.id, name: newUser.name, email: newUser.email };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    setUser(session);
    return { user: session };
  }, []);

  const login = useCallback((email, password) => {
    const users = getUsers();
    const found = users.find(u => u.email === email && u.password === password);
    if (!found) return { error: 'Invalid email or password.' };
    const session = { id: found.id, name: found.name, email: found.email };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    setUser(session);
    return { user: session };
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(SESSION_KEY);
    setUser(null);
  }, []);

  return { user, register, login, logout };
}
