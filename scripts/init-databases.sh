#!/bin/bash
set -e

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" <<-EOSQL
    CREATE DATABASE auth_db;
    CREATE DATABASE orders_db;
    CREATE DATABASE payments_db;
    CREATE DATABASE inventory_db;
    GRANT ALL PRIVILEGES ON DATABASE auth_db TO admin;
    GRANT ALL PRIVILEGES ON DATABASE orders_db TO admin;
    GRANT ALL PRIVILEGES ON DATABASE payments_db TO admin;
    GRANT ALL PRIVILEGES ON DATABASE inventory_db TO admin;
EOSQL

echo "Databases created successfully!"
