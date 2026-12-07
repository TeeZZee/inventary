# Схема базы данных

Каждая запись `Equipment` представляет одну инвентарную единицу. Таблица `Loan` хранит историю даже после архивирования оборудования.

```mermaid
erDiagram
    USER ||--o{ SESSION : "открывает сеанс"
    USER ||--o{ LOAN : "получает оборудование"
    USER |o--o{ LOAN : "оформляет выдачу"
    USER |o--o{ LOAN : "оформляет возврат или отмену"
    EQUIPMENT ||--o{ LOAN : "участвует в операциях"
    USER {
        uuid id PK
        string email UK
        string name
        string group
        string passwordHash
        enum role
        datetime createdAt
    }
    SESSION {
        uuid id PK
        uuid userId FK
        datetime expiresAt
    }
    EQUIPMENT {
        uuid id PK
        string code UK
        string name
        enum category
        string location
        string description
        enum status
        bytes image
        datetime createdAt
        datetime updatedAt
    }
    LOAN {
        uuid id PK
        uuid equipmentId FK
        uuid borrowerId FK
        uuid issuerId FK
        uuid closerId FK
        enum status
        datetime requestedAt
        datetime issuedAt
        datetime dueAt
        datetime closedAt
        datetime updatedAt
        string purpose
        string returnNote
    }
```

В PostgreSQL идентификаторы хранятся в полях `text` и получают значения UUID от Prisma. У `Loan` получатель и оборудование обязательны, сотрудник выдачи и сотрудник закрытия появляются после выполнения соответствующей операции. Сеанс хранит идентификатор JWT и время истечения. Поле `Equipment.image` содержит перекодированное WebP.

Частичные уникальные индексы гарантируют одну активную выдачу на единицу оборудования и одну открытую заявку на пару «студент — оборудование». Они созданы в SQL-миграции. Изменения статусов выдачи и оборудования проходят в общей транзакции. Просрочка вычисляется по сроку у активной записи.
