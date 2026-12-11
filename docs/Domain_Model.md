# DisTracking – Domain Model

## Overview

The domain model represents the main entities of DisTracking and their relationships. It describes the logical data model of the current application; it does not imply that every group of entities is implemented as a separate service.

## Bounded Contexts

The current DisTracking application is implemented as a single application. The following bounded contexts are identified as logical domain boundaries within that application. They are not independently deployed services.

### 1. User Productivity and Progress Context

This context covers the user's individual focus activity and personal progression.

**Main concepts and entities:**
- `USER_DATA`: personal application progress, points, and completed sessions.
- `POMODORO_SESSIONS`: focus and break sessions.
- `TASK_COMPLETIONS`: completed tasks and earned experience.
- `DAILY_QUESTS`: daily challenges and their status.
- `USER_ACHIEVEMENTS`: achievements earned by the user.
- `BUILDINGS`, `USER_INVENTORY`, and `USER_THEMES`: personal items and unlockable progression.
- `CITY_REBUILD_PROGRESS`, `CITY_REBUILD_TASKS`, and `CITY_DECORATIONS`: the user's individual Green Valley restoration progress.

**Boundary and responsibility:** This context owns the concepts that describe an individual user's focus activity, rewards, and personal progress. `USER_DATA` is the central user-progress record linking many of these activities.

### 2. Social and Shared City Context

This context covers relationships between users and shared, multi-user city data.

**Main concepts and entities:**
- `USERS`: application identities used in social relationships.
- `FRIENDSHIPS`: friendship requests and relationship status.
- `CITIES`: shared city records and ownership.
- `CITY_MEMBERS`: users participating in a city.
- `CITY_BUILDINGS`, `CITY_RESOURCES`, and `CITY_STATS`: the shared city's buildings, resources, and statistics.

**Boundary and responsibility:** This context owns social relationships and the shared-city model. Its city membership and shared resources are distinct from an individual user's Green Valley restoration progress.

### Relationship between the contexts

The two contexts are related through the user identity, but they represent different domain concepts:

- The Productivity and Progress Context tracks what an individual user does and earns.
- The Social and Shared City Context tracks how users connect and collaborate around shared cities.
- A user's personal Green Valley restoration records are not the same thing as a shared `CITIES` record.

These are logical boundaries within the existing application and database. They do not mean that DisTracking currently has separate databases, separate deployments, or microservices for these contexts.

## Entity Relationship Diagram

```mermaid
erDiagram
    USERS ||--o| USER_DATA : has
    USER_DATA ||--o{ BUILDINGS : owns
    USER_DATA ||--o{ POMODORO_SESSIONS : records
    USER_DATA ||--o{ TASK_COMPLETIONS : completes
    USER_DATA ||--o{ DAILY_QUESTS : receives
    USER_DATA ||--o{ USER_ACHIEVEMENTS : earns
    USER_DATA ||--o{ USER_INVENTORY : owns
    USER_DATA ||--o{ USER_THEMES : unlocks

    USER_DATA ||--o{ CITY_REBUILD_PROGRESS : progresses
    USER_DATA ||--o{ CITY_REBUILD_TASKS : completes
    USER_DATA ||--o{ CITY_DECORATIONS : places

    USERS ||--o{ FRIENDSHIPS : participates
    USERS ||--o{ CITY_MEMBERS : joins
    CITIES ||--o{ CITY_MEMBERS : contains
    CITIES ||--o{ CITY_BUILDINGS : contains
    CITIES ||--o{ CITY_RESOURCES : stores
    CITIES ||--|| CITY_STATS : has

    USERS {
        int id PK
        string username
        string email
    }

    USER_DATA {
        int id PK
        int user_id FK
        int points
        int completed_sessions
    }

    BUILDINGS {
        int id PK
        int user_data_id FK
        string building_type
        string name
        int cost
    }

    POMODORO_SESSIONS {
        string id PK
        int user_data_id FK
        string mode
        string status
        int duration_seconds
    }

    TASK_COMPLETIONS {
        int id PK
        int user_data_id
        string task_id
        string category
        int xp
    }

    DAILY_QUESTS {
        int id PK
        int user_data_id
        string quest_id
        string status
    }

    USER_ACHIEVEMENTS {
        int id PK
        int user_data_id FK
        string achievement_id
    }

    USER_INVENTORY {
        int user_data_id PK
        string item_id PK
        int quantity
    }

    USER_THEMES {
        int user_data_id PK
        string theme_id PK
    }

    CITY_REBUILD_PROGRESS {
        int user_data_id PK
        string city_id PK
        int stage
    }

    CITY_REBUILD_TASKS {
        int id PK
        int user_data_id
        string city_id
        string task_id
    }

    CITY_DECORATIONS {
        int user_data_id PK
        string city_id PK
        string slot_id PK
        string decoration_id
    }

    CITIES {
        int id PK
        int owner_id FK
        string name
    }

    CITY_MEMBERS {
        int id PK
        int city_id FK
        int user_id FK
    }

    CITY_BUILDINGS {
        int id PK
        int city_id FK
        string building_type
    }

    CITY_RESOURCES {
        int id PK
        int city_id FK
        string resource_type
        int quantity
    }

    CITY_STATS {
        int city_id PK
        int level
    }

    FRIENDSHIPS {
        int id PK
        int sender_id FK
        int receiver_id FK
        string status
    }
```

## Main Domain Entities

### User
Represents an authenticated application user.

### User Data
Stores the user's application progress, including points and completed Pomodoro sessions.

### Pomodoro Session
Represents a focus or break timer session and its status.

### Task Completion
Stores completed tasks and their earned experience points.

### Daily Quest
Represents daily challenges assigned to a user.

### Achievement
Stores achievements earned by users.

### Building and Inventory
Represent the user's purchased buildings and collected items.

### City Progress
Tracks the user's progress in restoring Green Valley, including completed stages and placed decorations.

### Social Entities
Friendships and city membership support social features.

## Domain Model Note

The database contains both user-specific Green Valley restoration tables and separate multi-user city tables.

These represent different parts of the application's data model and should not be interpreted as a single city relationship.
