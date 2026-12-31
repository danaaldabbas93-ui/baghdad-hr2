IF OBJECT_ID(N'dbo.AppUsers', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.AppUsers
    (
        [Id]           NVARCHAR(64)  NOT NULL PRIMARY KEY,
        [Email]        NVARCHAR(254) NOT NULL,
        [DisplayName]  NVARCHAR(160) NOT NULL,
        [Role]         NVARCHAR(64)  NOT NULL,
        [PasswordHash] NVARCHAR(MAX) NOT NULL,
        [IsActive]     BIT           NOT NULL DEFAULT (1),
        [CreatedAt]    DATETIME2     NOT NULL DEFAULT (SYSUTCDATETIME()),
        [UpdatedAt]    DATETIME2     NOT NULL DEFAULT (SYSUTCDATETIME())
    );

    CREATE UNIQUE INDEX UX_AppUsers_Email ON dbo.AppUsers ([Email]);
END;
GO

IF OBJECT_ID(N'dbo.HotelRecords', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.HotelRecords
    (
        [EntityType] NVARCHAR(64)  NOT NULL,
        [Id]         NVARCHAR(64)  NOT NULL,
        [Payload]    NVARCHAR(MAX) NOT NULL,
        [CreatedAt]  DATETIME2     NOT NULL DEFAULT (SYSUTCDATETIME()),
        [UpdatedAt]  DATETIME2     NOT NULL DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT PK_HotelRecords PRIMARY KEY ([EntityType], [Id]),
        CONSTRAINT CK_HotelRecords_Payload_IsJson CHECK (ISJSON([Payload]) = 1)
    );

    CREATE INDEX IX_HotelRecords_EntityType_CreatedAt
        ON dbo.HotelRecords ([EntityType], [CreatedAt] DESC);
END;
GO
