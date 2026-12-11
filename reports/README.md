# Project report: Software Design and Architecture

**Project:** DisTracking\
**Architecture:** Layered Monolithic Productivity Application\
**University:** Istanbul Atlas University\
**Course:** Software Design & Architecture\
**Faculty:** Faculty of Engineering and Natural Sciences\
**Instructor:** Dr. Ali Güneş\
**Semester:** 2026--2027 Fall Semester\
**Program:** Software Engineering

**Team members**

  Team member          Student / Member ID
  ------------------ ---------------------
  Pınar Ayşe Aslan               240504002
  Berra Birinci                  240504007

------------------------------------------------------------------------

## Overall project checklist

-   Repository scaffolded with a clear package structure (M1)
-   SOLID refactor documented with a before/after comparison (M2)
-   Design patterns documented (M3--M4)
-   Architectural style chosen and justified (M5)
-   Domain model and service decomposition documented (M6--M7)
-   Resilience pattern applied to an external call (M8)
-   Architecture Decision Records documented (M9)
-   Quality attribute scenario evaluated and a refactor made in response
    (M10)

------------------------------------------------------------------------

## Group information

### Question 1: Group members

**List the group number and the student/member ID for each team
member.**

**Group number:** Not provided in the available project information.

  Team member          Student / Member ID
  ------------------ ---------------------
  Pınar Ayşe Aslan               240504002
  Berra Birinci                  240504007

------------------------------------------------------------------------

### Question 2: Third-party frameworks

**Did you use any open-source frameworks or libraries not covered in the
course? Which ones, and how did they help?**

DisTracking uses several open-source frameworks and libraries to support
its functionality:

-   **Flask:** Provides the web application framework and backend
    routing.
-   **Authlib:** Handles Google OAuth authentication.
-   **python-dotenv:** Loads environment variables from the `.env` file.
-   **Supabase:** Provides external storage and data access for the
    music feature.
-   **HTTPX:** Supports HTTP communication with external services.
-   **Flask-WTF:** Provides CSRF protection.
-   **Pytest:** Supports automated testing.

These libraries reduce the need to implement common infrastructure from
scratch and allow the development team to focus on the application's
core functionality.

**Dependency note:** PyTorch appears in the dependency files, but it is
not currently used in the main application code.

------------------------------------------------------------------------

## Structure and design principles (Modules 1--2)

### Question 3: Package structure

**How is your codebase organized into packages/modules? What was the
reasoning behind that structure?**

DisTracking is organized into packages and modules according to their
responsibilities:

-   `routes/` contains Flask Blueprints and application endpoints,
    grouped by functionality.
-   `models/` contains application operations and feature-related logic.
-   `repositories/` contains selected database query operations,
    including `UserRepository`.
-   `database/` manages database connections and external service
    clients.
-   `templates/` contains the HTML templates used by the presentation
    layer.
-   `static/` contains CSS, JavaScript, images, and audio assets.
-   `tests/` contains automated tests.
-   `app.py` initializes the Flask application and registers the
    Blueprints.

This structure follows a separation-of-concerns approach. It makes the
codebase easier to navigate, maintain, and extend. Although database
connection management is centralized, some models still perform direct
database operations.

------------------------------------------------------------------------

### Question 4: SOLID in practice

**Describe one place where you deliberately applied a SOLID principle
(or refactored toward one). Include a short before/after comparison.**

We refactored selected user-related database operations toward the
**Single Responsibility Principle (SRP)** by separating SQL queries and
database connection handling from the user-facing model functions.

**Before — `models/user.py`**

The model function resolved the current user's data ID, opened the
database connection, executed the SQL query, and closed the connection
itself:

```python
def get_user_data():
    user_data_id = get_current_user_data_id()
    if user_data_id is None:
        return None
    conn = get_db()
    try:
        return conn.execute(
            "SELECT * FROM user_data WHERE id = ?",
            (user_data_id,)
        ).fetchone()
    finally:
        conn.close()
```

**After — `models/user.py`**

The model function now resolves the current user's data ID and delegates
the database operation to `UserRepository`:

```python
def get_user_data():
    user_data_id = get_current_user_data_id()
    if user_data_id is None:
        return None
    return _user_repository.get_user_data_by_id(user_data_id)
```

**Database access — `repositories/user_repository.py`**

The repository now owns the SQL query and connection lifecycle:

```python
class UserRepository:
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

The same separation was applied to the selected profile and building
queries through `get_profile_by_user_id()` and
`get_buildings_by_user_data_id()`.

**Result**

The model layer no longer needs to contain the SQL implementation for
these selected operations. `UserRepository` is responsible for data
access, while the model functions retain the user-facing operations and
their existing function names. This keeps the callers' interface
compatible while making the persistence code more centralized and
easier to maintain or test.

**Scope limitation:** This was a focused refactor, not a complete
migration of all database access in DisTracking. Other modules still
perform direct database operations.

**Before/After visual comparison:**

![Before and after comparison of the UserRepository refactor](figures/DisTracking_SOLID_Before_After.png)

------------------------------------------------------------------------

## Design patterns (Modules 3--4)

### Question 5: Creational or structural patterns

**Which creational or structural patterns did you use, and what problem
did each one solve in your system? If you considered one and decided
against it, say why.**

DisTracking implements the **Factory Pattern**, a creational design
pattern, through the `TaskRecommendationStrategyFactory` class.

The factory creates the appropriate task recommendation strategy based
on the user's selected need. This separates object creation from the
route handling logic and makes the recommendation system easier to
organize and extend.

The project also uses the **Repository Pattern** through
`UserRepository`, which separates selected user-related database
operations from the user model. However, Repository is a data access
pattern rather than a classic GoF structural pattern.

**Strategy and Factory visual comparison**

The following figure illustrates how strategy selection and strategy
creation are organized in the task recommendation design.

![Strategy and Factory pattern comparison](figures/DisTracking_Strategy_Factory_Before_After.png)

**Figure file:** `reports/figures/DisTracking_Strategy_Factory_Before_After.png`

**Pattern scope:** No additional GoF creational or structural pattern
has been identified in the current implementation.

------------------------------------------------------------------------

### Question 6: Behavioral patterns

**Which behavioral patterns did you use, and what problem did each one
solve?**

DisTracking uses the **Strategy Pattern** to organize its task
recommendation system.

Users can select their current needs or focus states, and the
application provides different break recommendations accordingly.

The main abstraction is `TaskRecommendationStrategy`, which defines a
common `recommend()` method. The concrete strategies include:

-   `PhysicalResetStrategy`
-   `MindfulnessStrategy`
-   `SensoryResetStrategy`
-   `CreativeBreakStrategy`
-   `CognitiveGameStrategy`

Each strategy implements a different recommendation behavior.

The `TaskRecommendationContext` executes the selected strategy, while
the `TaskRecommendationStrategyFactory` determines which strategy should
be created based on the user's selection.

This design keeps recommendation behaviors separate and allows new
strategies to be introduced without rewriting the entire recommendation
process. However, the Factory mapping must also be updated when a new
user need is introduced.

------------------------------------------------------------------------

## Architectural style (Module 5)

### Question 7: Architectural style

**Which architectural style did you choose (layered, event-driven,
microservices, or another)? What quality attributes drove that choice,
and what did you give up to get them?**

DisTracking follows a **Layered Monolithic Architecture** using Flask.

The application is organized into four main layers:

1.  **Presentation Layer:** HTML templates, CSS, and JavaScript provide
    the user interface.
2.  **Route / Controller Layer:** Flask Blueprints handle incoming
    requests and coordinate application operations.
3.  **Business Logic Layer:** Models and application components
    implement functionality such as Pomodoro sessions, task
    recommendations, achievements, and city management.
4.  **Data Access Layer:** SQLite database connections, selected
    repository operations, and external data access are handled here.

We chose this architecture because the project has multiple related
features but does not require independently deployed services at its
current scale.

The layered structure improves organization, maintainability, and
separation of responsibilities while keeping communication between
features straightforward.

**Trade-off:** Individual features cannot be deployed or scaled
independently. Some modules also remain dependent on the same
application. However, this approach was considered more appropriate than
introducing the operational complexity of microservices for the current
project scope.

------------------------------------------------------------------------

## Domain-driven design (Module 6)

### Question 8: Domain model

**Describe your domain model. Did you identify more than one bounded
context? If yes, what is the boundary between them?**

DisTracking's domain model can be organized into two logical bounded
contexts:

**1. User Productivity and Progress Context**

This context manages individual productivity activities and personal
progress. Its main entities include User Data, Pomodoro Sessions, Task
Completions, Daily Quests, Achievements, Buildings, Inventory, Themes,
and Green Valley Restoration Progress.

**2. Social and Shared City Context**

This context represents shared and social features. Its entities include
Friendships, Cities, City Members, City Buildings, City Resources, and
City Statistics.

The boundary between these contexts is based on responsibility. The
first context focuses on an individual's productivity and personal
progression, while the second focuses on relationships and shared
city-related data.

These are logical bounded contexts within the same Flask monolithic
application, not independently deployed services.

The domain model also distinguishes individual Green Valley restoration
progress from the data structures used for multi-user city management.

------------------------------------------------------------------------

## Microservices (Module 7)

### Question 9: Service decomposition

**Is your system one service or several? If several, how did you decide
the boundaries? If one, explain why splitting it further would not have
helped.**

DisTracking is implemented as a **single deployable Flask application**
rather than a collection of independently deployable microservices.

Although the application contains distinct functional areas such as
Pomodoro sessions, task recommendations, user profiles, achievements,
city management, authentication, and music, these features operate
within the same application.

We considered the responsibilities of the system and decided that
separating them into independent services would introduce unnecessary
complexity at the current project scale.

A microservices architecture would require additional infrastructure for
inter-service communication, deployment, service discovery, monitoring,
and distributed data management. These costs would outweigh the benefits
for the current scope and development resources.

Instead, we organized the application using Flask Blueprints and a
layered architecture. This provides internal modularity while keeping
deployment and communication straightforward.

The application also integrates with external services, including
Supabase for music-related storage and data access and Google OAuth for
authentication. However, these are external dependencies, not
independently deployed DisTracking microservices.

If the system grows significantly, selected functional areas could be
evaluated for future service extraction.

------------------------------------------------------------------------

### Question 10: API design

**How do your services (or your service and its clients) communicate?
Describe the API contract for at least one endpoint.**

DisTracking uses HTTP-based REST-style endpoints to enable communication
between the frontend and the Flask backend.

**Read operation**

For example, `GET /api/market/catalog` allows the frontend to retrieve
market-related information. The endpoint returns a JSON response
containing the user's available themes, buildings, and inventory items.

**Data-modifying operation**

For operations that modify data, the application uses POST requests. For
example, `POST /api/market/items/buy` accepts an `item_id` in the JSON
request body and processes the purchase for the authenticated user.

The backend returns JSON responses containing operation results and
appropriate HTTP status codes. For example, unauthenticated purchase
requests receive a `401 Unauthorized` response.

This API structure allows the frontend and backend to exchange
structured data and keeps application operations organized through
dedicated endpoints.

------------------------------------------------------------------------

## Distributed systems and resilience (Module 8)

### Question 11: Resilience patterns

**Where did you apply a retry, timeout, or circuit breaker? What failure
was it protecting against?**

DisTracking implements a retry mechanism for selected read-only
operations that communicate with Supabase.

The retry logic is implemented in `database/retry_handler.py` through
the `retry_supabase_read()` function.

The mechanism protects the application against temporary network and
server failures, including selected HTTP errors and transport errors.

The function allows up to three attempts by default. It uses exponential
backoff, with delays increasing between attempts (0.25 seconds and 0.5
seconds by default).

Only operations that are safe to repeat are eligible for automatic
retries. Purchase and other state-changing operations are excluded to
prevent duplicate actions.

This mechanism improves reliability when the external service
experiences temporary failures. Non-retryable errors are raised
immediately, and failures are propagated after the maximum number of
attempts.

**Before/After visual comparison**

![Retry mechanism before and after comparison](figures/DisTracking_Retry_Before_After.png)

**Figure file:** `reports/figures/DisTracking_Retry_Before_After.png`

------------------------------------------------------------------------

### Question 12: Consistency trade-offs

**Did any part of your system have to choose between consistency and
availability? How did you resolve it?**

DisTracking uses both SQLite and Supabase in its music purchasing
workflow, which introduces a data consistency challenge.

SQLite stores the user's point balance, while Supabase stores
music-related records such as purchased tracks. When a user purchases a
track, the application first deducts the required points from SQLite and
then records the purchase in Supabase.

**Compensating action**

If the Supabase purchase registration fails, the application attempts to
refund the deducted points in SQLite. This compensating action is
designed to reduce inconsistent states between the two databases.

**Limitation and trade-off**

However, SQLite and Supabase do not share a single atomic transaction.
Therefore, the application cannot guarantee that both operations will
always succeed or fail together. For example, an unexpected application
failure between the point deduction and the Supabase registration could
leave the user's balance changed without a corresponding purchase
record.

This approach keeps the implementation relatively simple, but it
introduces a consistency risk when communicating with an external
database. A more advanced solution could use a dedicated transaction
coordination or recovery mechanism if the system grows.

------------------------------------------------------------------------

## Architecture documentation (Module 9)

### Question 13: Architecture Decision Records

**Include at least one Architecture Decision Record (context, decision,
consequences) for a real trade-off your group made.**

The project documents its architectural decisions through Architecture
Decision Records (ADRs).

One important decision is **ADR-001: Use a Layered Monolithic
Architecture**.

**Context**

DisTracking contains several related features, including Pomodoro
sessions, task recommendations, city management, achievements,
authentication, and music. The application needed a structure that
separated responsibilities while keeping the features integrated.

**Decision**

We chose a layered monolithic architecture using Flask, separating the
application into Presentation, Route / Controller, Business Logic, and
Data Access layers.

**Consequences**

This decision provides clearer separation of responsibilities and makes
the application easier to organize and maintain. Features can
communicate within the same application without requiring inter-service
communication.

However, individual modules cannot be scaled independently, and some
parts of the application remain dependent on the same deployment.

Additional ADRs document decisions about SQLite, Flask Blueprints,
Strategy and Factory Patterns, Supabase, and Google OAuth.

------------------------------------------------------------------------

### Question 14: Architecture diagram

**Include a C4-style (or equivalent) diagram of your overall system
architecture and explain the steps in it.**

The DisTracking architecture follows a layered monolithic structure. The
C4-style architecture documentation describes the system from the user's
interaction with the application to its internal components and external
integrations.

At the system level, the user interacts with DisTracking through its web
interface. The application communicates with external services such as
Google OAuth and Supabase.

At the application level, the Presentation Layer contains HTML
templates, CSS, and JavaScript. These communicate with the Flask
application through its routes and endpoints.

The Route / Controller Layer is organized using Flask Blueprints, which
group functionality such as authentication, tasks, Pomodoro sessions,
city management, and music.

The Business Logic Layer contains models and components responsible for
application operations. It also includes the Strategy and Factory
Patterns for task recommendations and the `UserRepository` for selected
user-related database queries.

Finally, the Data Access Layer connects the application to SQLite, while
the music module uses Supabase for external music-related data and
storage.

The architecture keeps these responsibilities organized within a single
Flask application while integrating the required external services.

**System architecture diagram**

The diagram below presents the main application layers, internal
components, data stores, and external integrations described in this
report.

![DisTracking System
Architecture](figures/distracking-architecture-detailed.png)

**Figure file:** `reports/figures/distracking-architecture-detailed.png`

------------------------------------------------------------------------

## Quality evaluation and refactoring (Module 10)

### Question 15: Quality attribute scenario

**State one quality attribute scenario you evaluated your design against
(for example: "the system should handle a 10x traffic spike without
manual intervention"). What did the evaluation find?**

Reliability was selected as an important quality attribute for
DisTracking because the application depends on external services for
some of its functionality.

**Scenario**

When a user accesses the music feature, the application may encounter a
temporary network failure or an unavailable Supabase service while
retrieving music-related data.

**Expected response**

The application should handle temporary failures without immediately
abandoning the operation or creating duplicate state changes.

**Evaluation**

The existing implementation includes error handling and a retry
mechanism for selected read-only Supabase operations. Temporary network
and server errors can trigger up to three attempts with exponential
backoff.

State-changing operations, such as purchases, are excluded from
automatic retries to avoid duplicate actions.

The evaluation showed that the retry mechanism improves resilience
against temporary external service failures. However, it does not
guarantee availability when the external service remains unavailable.

The evaluation also identified opportunities to improve observability
through structured logging and to strengthen failure-recovery testing.

------------------------------------------------------------------------

### Question 16: Refactor driven by the evaluation

**Describe a refactor you made as a direct result of that evaluation.**

Following the reliability evaluation, logging was centralized to improve
the application's observability and make errors easier to investigate.

A shared logging configuration was introduced so that application
modules could use a consistent logging format and configurable log
level.

The configuration uses Python's built-in `logging` module and reads the
log level from the `LOG_LEVEL` environment variable, defaulting to
`INFO`.

A shared `get_logger()` function allows modules to obtain their own
named loggers while following the same configuration.

This refactoring makes it easier to identify errors and understand
application behavior during development and debugging.

The retry mechanism for selected read-only Supabase operations also
remains in place as a separate reliability improvement.

------------------------------------------------------------------------

## Overall discussion

### Question 17: Struggles

**What were the biggest struggles in the project, and how did you
address them?**

One of the biggest challenges during the development of DisTracking was
integrating multiple features into a single application while keeping
the system functional and consistent.

The Pomodoro timer required careful development and debugging to ensure
that session states, countdown behavior, and user interactions worked
correctly.

Google OAuth integration was another challenge. Connecting
authentication with user profiles and ensuring that user information was
loaded correctly required several debugging and configuration steps.

Database management also required attention as the application grew.
Managing user data, productivity progress, rewards, and other related
records while maintaining correct database operations was an important
part of the development process.

Frontend and backend integration presented additional difficulties.
Ensuring that JavaScript interactions communicated correctly with Flask
endpoints, while keeping the interface responsive and consistent,
required repeated testing and adjustments.

The theme system was challenging because different visual themes needed
to work with shared interface components without causing unwanted color
or layout conflicts. Integrating Supabase with the music feature also
introduced external service configuration and communication challenges.

Finally, developing the Emergency Portal required coordinating different
recovery activities and their interactions with the main application.

These challenges were addressed through iterative development,
debugging, testing, and adjustments to the application's structure and
interface. The process helped improve the separation of responsibilities
and the overall integration of the system.

------------------------------------------------------------------------

### Question 18: Contributions and AI tool usage

**State each team member's individual contributions. Additionally, state
if/how you used generative AI tools (ChatGPT, Copilot, etc.) in the
project.**

**Pınar Ayşe Aslan (240504002)**

Pınar Ayşe Aslan was primarily responsible for the system's design and
implementation. Her contributions included the overall architecture,
backend and database development, frontend and user interface
development, design pattern integration, technical implementation, and
presentation preparation.

**Berra Birinci (240504007)**

Berra Birinci contributed to the testing and evaluation process. Her
responsibilities included reviewing the architecture documentation,
testing backend and database functionality, testing frontend features,
identifying issues, supporting problem-solving, preparing and executing
test scenarios, evaluating usability, and reviewing the report.

**AI Tool Usage**

ChatGPT was used as a supporting tool during development. It assisted
with coding discussions, debugging, architectural decisions,
documentation, and preparation of project materials. The team reviewed
and adapted the suggestions to the project's actual implementation.

------------------------------------------------------------------------

### Question 19: Extras

**Did you implement anything not covered by the questions above? What,
and why?**

In addition to its core Pomodoro functionality, DisTracking combines
productivity tools with interactive elements to make focused work more
engaging.

The application includes a **city-building reward system** where users
earn points through productivity activities and use them to develop
their virtual environment.

It also includes a **Market** where users can unlock themes, music, and
other items using earned points. This allows users to personalize their
study environment.

The **Emergency Portal** provides recovery activities for users who need
a break or have difficulty maintaining focus. These features are
intended to support users beyond simple time tracking.

The additional features were designed to make productivity more
interactive and encourage users to maintain their focus through visual
progress and personalization.


------------------------------------------------------------------------

## Figure placement in the repository

Keep the report and all three comparison figures in the following
structure so that the relative image links above work on GitHub:

```text
reports/
├── README.md
└── figures/
    ├── DisTracking_SOLID_Before_After.png
    ├── DisTracking_Strategy_Factory_Before_After.png
    ├── DisTracking_Retry_Before_After.png
    └── distracking-architecture-detailed.png
```

The Markdown image paths are relative to `reports/README.md`. Therefore,
the `figures/` folder must be inside `reports/`, not beside it.
