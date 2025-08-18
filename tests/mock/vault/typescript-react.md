---
tags: [typescript, react, frontend, types]
created: 2024-01-12
modified: 2024-01-22
---

# TypeScript with React

Advanced TypeScript patterns for React development.

## Component Props Typing

```tsx
interface UserProps {
  id: number;
  name: string;
  email?: string;
  onUpdate: (user: User) => void;
}

const UserComponent: React.FC<UserProps> = ({ id, name, email, onUpdate }) => {
  // Component implementation
};
```

## Generic Components

```tsx
interface ListProps<T> {
  items: T[];
  renderItem: (item: T) => React.ReactNode;
  keyExtractor: (item: T) => string;
}

function List<T>({ items, renderItem, keyExtractor }: ListProps<T>) {
  return (
    <ul>
      {items.map((item) => (
        <li key={keyExtractor(item)}>{renderItem(item)}</li>
      ))}
    </ul>
  );
}
```

## Related Notes

- [[react-components.md]] - React component patterns
- [[javascript-patterns.md]] - Core JavaScript patterns

## Dependencies

- TypeScript 5.0+
- React 18+
- @types/react
