# DisTracking – SOLID Principles and Design Patterns

## 1. Strategy Pattern

### Purpose

DisTracking uses the Strategy Pattern to provide different break recommendations based on the user's current needs.

Instead of placing all recommendation logic inside a single function, each recommendation category has its own strategy class.

### Implementation

The main abstraction is `TaskRecommendationStrategy`, which defines the `recommend()` method.

The concrete strategies are:

- `PhysicalResetStrategy`
- `MindfulnessStrategy`
- `SensoryResetStrategy`
- `CreativeBreakStrategy`
- `CognitiveGameStrategy`

Each strategy selects a suitable task from its own category.

### How It Works

1. The user selects their current focus state.
2. The application identifies the corresponding strategy.
3. The selected strategy recommends a suitable task.
4. The recommendation context executes that strategy.

## 2. Factory Pattern

The `TaskRecommendationStrategyFactory` is responsible for creating the appropriate strategy object.

It maps user needs to strategy classes.

For example:

- `mentally_tired` → `MindfulnessStrategy`
- `anxious` → `MindfulnessStrategy`
- `distracted` → `SensoryResetStrategy`
- `need_movement` → `PhysicalResetStrategy`
- `creative_break` → `CreativeBreakStrategy`
- `brain_game` → `CognitiveGameStrategy`

This keeps strategy creation separate from the recommendation execution process.

## 3. SOLID Principles in DisTracking

### S – Single Responsibility Principle

Each class has a focused responsibility.

- Strategy classes handle task recommendations.
- `TaskRecommendationStrategyFactory` creates the appropriate strategy.
- `TaskRecommendationContext` executes the selected strategy.

### O – Open/Closed Principle

The Strategy Pattern allows new recommendation strategies to be introduced without rewriting the existing recommendation algorithm.

However, the Factory mapping must also be updated when a new user need and strategy are introduced.

### L – Liskov Substitution Principle

All concrete strategy classes follow the `TaskRecommendationStrategy` contract.

They can be used through the same `recommend()` interface and return a recommended task or `None`.

### I – Interface Segregation Principle

The `TaskRecommendationStrategy` abstraction contains a small interface with one main method: `recommend()`.

Implementations do not need to depend on unnecessary methods.

### D – Dependency Inversion Principle

`TaskRecommendationContext` works with a strategy object rather than implementing recommendation rules itself.

This separates the execution of a recommendation from the specific strategy selected.

## 4. Class Responsibilities

| Class | Responsibility |
|---|---|
| `TaskRecommendationStrategy` | Defines the common strategy interface |
| `CategoryStrategy` | Implements shared category-based recommendation logic |
| `PhysicalResetStrategy` | Recommends physical reset activities |
| `MindfulnessStrategy` | Recommends mindfulness activities |
| `SensoryResetStrategy` | Recommends sensory reset activities |
| `CreativeBreakStrategy` | Recommends creative activities |
| `CognitiveGameStrategy` | Recommends cognitive mini-games |
| `TaskRecommendationStrategyFactory` | Creates the appropriate strategy |
| `TaskRecommendationContext` | Executes the selected strategy |

## 5. Design Benefits

The combination of Strategy and Factory Patterns provides:

- Separation of responsibilities.
- More organized recommendation logic.
- Easier maintenance and extension.
- Reduced dependency between strategy selection and execution.
- A consistent interface for different recommendation methods.

## 6. Conclusion

DisTracking uses the Strategy Pattern to organize its task recommendation system and the Factory Pattern to manage strategy creation.

These patterns support several SOLID principles and make the recommendation module easier to understand, maintain, and extend.

## 7. Documented SOLID Refactoring: User Data Access (Before / After)

### Refactoring Goal

The user model previously combined user-facing model functions with direct SQLite access. The refactoring separates persistence operations from the model layer by moving the SQL queries and connection lifecycle into `UserRepository`. The existing model functions remain in place so routes can continue using the same public functions.

### Before: Direct Database Access in `models/user.py`

In the backup version, functions such as `get_user_data()`, `get_user_profile()`, and `get_user_buildings()` opened database connections and executed SQL queries directly inside the model module. For example:

```python
def get_user_data():
    user_data_id = get_current_user_data_id()
    if user_data_id is None:
        return None
    conn = get_db()
    try:
        return conn.execute(
            "SELECT * FROM user_data WHERE id = ?",
            (user_data_id,),
        ).fetchone()
    finally:
        conn.close()
```

The same module also contained direct SQL and connection handling for profile and building data. This meant the model layer was responsible both for coordinating user-related operations and for persistence details.

### After: Persistence Delegated to `UserRepository`

In the current version, `models/user.py` delegates the database reads to `UserRepository` while keeping the user-facing functions available:

```python
from repositories.user_repository import UserRepository

_user_repository = UserRepository()

def get_user_data():
    user_data_id = get_current_user_data_id()
    if user_data_id is None:
        return None
    return _user_repository.get_user_data_by_id(user_data_id)


def get_user_profile():
    user_id = session.get("user_id")
    if not user_id:
        return None
    return _user_repository.get_profile_by_user_id(user_id)


def get_user_buildings():
    user_data_id = get_current_user_data_id()
    if user_data_id is None:
        return []
    return _user_repository.get_buildings_by_user_data_id(user_data_id)
```

The corresponding SQL statements and connection closing are now implemented in `repositories/user_repository.py`. For example:

```python
def get_user_data_by_id(self, user_data_id):
    conn = get_db()
    try:
        return conn.execute(
            "SELECT * FROM user_data WHERE id = ?",
            (user_data_id,),
        ).fetchone()
    finally:
        conn.close()
```

### Before / After Summary

| Concern | Before | After |
|---|---|---|
| User-facing model functions | `models/user.py` | `models/user.py` |
| SQL query execution for user data, profile, and buildings | `models/user.py` | `repositories/user_repository.py` |
| Database connection lifecycle for these reads | `models/user.py` | `repositories/user_repository.py` |
| Public model function names used by callers | Present | Preserved |

### SOLID Principle Addressed

**Single Responsibility Principle (SRP):** the refactoring gives the persistence operations a dedicated class, `UserRepository`. The model module now coordinates user-related operations and delegates database reads instead of also owning the SQL and connection-management details. This is a focused responsibility separation between the model-facing layer and the persistence layer.

The change also improves **Separation of Concerns** by isolating SQL and connection lifecycle code in the repository. It should not be interpreted as proof that every database query in the whole application has been moved to repositories; this documented refactoring covers the user data, profile, and building reads shown above.

### Compatibility and Scope

The public functions `get_user_data()`, `get_user_profile()`, and `get_user_buildings()` remain in `models/user.py`, so existing callers can continue using them. The repository methods return SQLite rows, preserving the callers' expected row-based access. This refactoring changes where persistence is implemented, not the intended user-facing behavior.

**Evidence used:** the pre-refactoring `zip/models/user.py` from the project backup, the current `models/user.py`, and the current `repositories/user_repository.py`.
