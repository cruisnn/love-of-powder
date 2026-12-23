// A very small event bus. The game engine and the interface talk only through this and the save store.
export function createBus() {
  const map = new Map();
  const off = (type, fn) => { const set = map.get(type); if (set) set.delete(fn); };
  return {
    on(type, fn) { if (!map.has(type)) map.set(type, new Set()); map.get(type).add(fn); return () => off(type, fn); },
    off,
    emit(type, data) {
      const set = map.get(type); if (!set) return;
      for (const fn of [...set]) { try { fn(data); } catch (e) { console.error("listener for " + type + " failed: " + (e && e.message || e)); } }
    }
  };
}
