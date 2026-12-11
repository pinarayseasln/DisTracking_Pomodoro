
# DisTracking – Architecture Decision Records (ADR)

This document records the main architectural decisions reflected in the current DisTracking implementation.

---

## ADR-001: Use a Layered Monolithic Architecture

**Status:** Accepted

### Context

DisTracking contains multiple application features, including Pomodoro sessions, task recommendations, city management, achievements, authentication, and music.

The application needs a structure that separates responsibilities while keeping its features integrated.

### Decision

The application uses a layered monolithic architecture with Flask.

The main responsibilities are separated into:

- Presentation Layer
- Route / Controller Layer
- Business Logic Layer
- Data Access Layer

The application runs as a single Flask application.

### Consequences

**Benefits:**
- Clear separation of responsibilities.
- Easier organization and maintenance.
- Features can communicate within the same application.

**Trade-offs:**
- Some modules remain dependent on the same application.
- Scaling individual features independently would require additional architectural work.

---

## ADR-002: Use SQLite for Application Data

**Status:** Accepted

### Context

DisTracking needs persistent storage for user accounts, progress, Pomodoro sessions, buildings, resources, achievements, and other application data.

### Decision

SQLite is used as the relational database.

The application accesses the database through Python's `sqlite3` module.

Database connection management is centralized in `database/db.py`, while selected user-related queries are handled through `UserRepository`.

### Consequences

**Benefits:**
- Lightweight database setup.
- No separate database server is required.
- Supports relational tables, constraints, and transactions.

**Trade-offs:**
- Concurrent write workloads may become a limitation as usage grows.
- Some models still access SQLite directly, so data access is not fully centralized.

---

## ADR-003: Use Flask Blueprints for Route Organization

**Status:** Accepted

### Context

The application contains multiple functional areas and API endpoints.

Keeping every endpoint in a single route module would make the application harder to organize.

### Decision

Flask Blueprints are used to separate routes by feature.

Examples include:

- Authentication
- Pomodoro
- Tasks
- City
- Buildings
- Music
- Friends
- Achievements

The blueprints are registered in `app.py`.

### Consequences

**Benefits:**
- Routes are grouped by functionality.
- The application structure is easier to navigate.
- Features can be maintained more independently.

**Trade-offs:**
- Shared business logic still needs clear organization across modules.

---

## ADR-004: Use Strategy and Factory Patterns for Task Recommendations

**Status:** Accepted

### Context

Users can select different focus states, such as feeling distracted, anxious, or mentally tired.

Each state requires a different type of break recommendation.

### Decision

The Strategy Pattern is used to implement different recommendation behaviors.

The Factory Pattern is used to create the appropriate strategy based on the selected user need.

`TaskRecommendationContext` executes the selected strategy.

### Consequences

**Benefits:**
- Recommendation logic is separated by category.
- Strategy implementations share a common interface.
- Strategy selection is separated from recommendation execution.

**Trade-offs:**
- A new user need must be added to the Factory mapping.
- Additional strategy classes require maintenance.

---

## ADR-005: Use Supabase for Music-Related Services

**Status:** Accepted

### Context

DisTracking includes a music feature that uses external storage and music-related data.

### Decision

Supabase is integrated for music-related storage and data access.

The application has a dedicated Supabase client in `database/supabase_client.py` and music endpoints in `routes/music.py`.

### Consequences

**Benefits:**
- Music assets can be stored externally.
- Music-related services are separated from the local SQLite database.

**Trade-offs:**
- Music functionality depends on an external service.
- Network availability and service configuration can affect the feature.

---

## ADR-006: Use Google OAuth for Authentication

**Status:** Accepted

### Context

DisTracking supports user authentication and Google account integration.

### Decision

Google OAuth is configured through the application's OAuth integration.

The Google OpenID Connect discovery endpoint is used, with the `openid`, `email`, and `profile` scopes.

Credentials are loaded from environment variables.

### Consequences

**Benefits:**
- Users can authenticate with their Google accounts.
- Authentication is integrated with an established identity provider.

**Trade-offs:**
- Authentication depends on Google's external service.
- OAuth credentials and callback configuration must be maintained securely.

---

## Summary

The current DisTracking architecture combines:

- Flask for the web application.
- A layered monolithic structure for organizing responsibilities.
- SQLite for relational application data.
- Flask Blueprints for feature-based route organization.
- Repository, Strategy, and Factory Patterns for selected responsibilities.
- Supabase for music-related services.
- Google OAuth for external authentication.

These decisions provide a structured foundation for the application's current features while leaving room for future improvements.
