---
tags: [react, components, frontend, javascript]
created: 2024-01-10
modified: 2024-01-25
---

# React Component Patterns

Best practices for building React components with modern patterns.

## Functional Components with Hooks

Modern React development favors functional components:

```jsx
import React, { useState, useEffect } from "react";

const UserProfile = ({ userId }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUser(userId).then((userData) => {
      setUser(userData);
      setLoading(false);
    });
  }, [userId]);

  if (loading) return <div>Loading...</div>;

  return (
    <div className="user-profile">
      <h2>{user.name}</h2>
      <p>{user.email}</p>
    </div>
  );
};
```

## Custom Hooks

Reusable logic extraction:

```javascript
function useLocalStorage(key, initialValue) {
  const [storedValue, setStoredValue] = useState(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      return initialValue;
    }
  });

  const setValue = (value) => {
    try {
      setStoredValue(value);
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error(error);
    }
  };

  return [storedValue, setValue];
}
```

## Related Notes

- [[javascript-patterns.md]] - Core JavaScript patterns
- [[typescript-react.md]] - TypeScript with React
- `components/` - Component implementations

## Dependencies

- React 18+
- TypeScript
- React Router
- Styled Components

## Testing

Components should be tested with:

- Jest
- React Testing Library
- Enzyme (legacy)
