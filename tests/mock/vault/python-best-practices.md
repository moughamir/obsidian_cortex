---
tags: [python, best-practices, coding-standards]
created: 2024-01-05
modified: 2024-01-15
---

# Python Best Practices

Essential Python coding standards and best practices.

## Code Organization

```python
"""
Module for user management operations.

This module provides functions for creating, updating, and managing
user accounts in the system.
"""

import logging
from typing import Optional, List, Dict
from dataclasses import dataclass

logger = logging.getLogger(__name__)

@dataclass
class User:
    """User data model."""
    id: int
    name: str
    email: str
    active: bool = True

class UserManager:
    """Manages user operations."""

    def __init__(self, database_url: str):
        self.database_url = database_url
        self.users: Dict[int, User] = {}

    async def create_user(self, name: str, email: str) -> User:
        """Create a new user."""
        user_id = len(self.users) + 1
        user = User(id=user_id, name=name, email=email)
        self.users[user_id] = user
        logger.info(f"Created user: {user.name}")
        return user

    async def get_user(self, user_id: int) -> Optional[User]:
        """Get user by ID."""
        return self.users.get(user_id)
```

## Error Handling

```python
class UserNotFoundError(Exception):
    """Raised when user is not found."""
    pass

async def safe_user_operation(user_id: int) -> Optional[User]:
    """Safely perform user operation with proper error handling."""
    try:
        user = await get_user(user_id)
        if not user:
            raise UserNotFoundError(f"User {user_id} not found")
        return user
    except UserNotFoundError as e:
        logger.error(f"User operation failed: {e}")
        return None
    except Exception as e:
        logger.error(f"Unexpected error: {e}")
        raise
```

## Related Notes

- [[python-testing.md]] - Python testing strategies
- [[django-patterns.md]] - Django-specific patterns

## Dependencies

- Python 3.9+
- typing
- dataclasses
- logging
