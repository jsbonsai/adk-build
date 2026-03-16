"""
Local SQLite database for tracking user MCP connections.
This is a production-ready solution that can be easily migrated to PostgreSQL later.
"""
import sqlite3
import json
import hashlib
from datetime import datetime
from typing import List, Dict, Optional
import logging
from contextlib import contextmanager
import os

logger = logging.getLogger(__name__)

class UserMCPDatabase:
    def __init__(self, db_path: str = "composio_users.db"):
        """Initialize the database with the given path."""
        self.db_path = db_path
        # Enable WAL mode for better concurrency
        self.init_database()
        with self.get_connection() as conn:
            conn.execute("PRAGMA journal_mode=WAL")
            conn.execute("PRAGMA busy_timeout=5000")  # Wait 5 seconds on locks
    
    @contextmanager
    def get_connection(self):
        """Context manager for database connections."""
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row  # Enable column access by name
        try:
            yield conn
            conn.commit()
        except Exception as e:
            conn.rollback()
            raise e
        finally:
            conn.close()
    
    def init_database(self):
        """Create tables if they don't exist."""
        with self.get_connection() as conn:
            cursor = conn.cursor()
            
            # User connections table
            cursor.execute('''
                CREATE TABLE IF NOT EXISTS user_mcp_connections (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_identifier TEXT NOT NULL,
                    user_type TEXT NOT NULL DEFAULT 'email',  -- 'email' or 'anonymous'
                    toolkit TEXT NOT NULL,
                    mcp_server_id TEXT UNIQUE NOT NULL,
                    connection_id TEXT,
                    auth_url TEXT,
                    auth_completed BOOLEAN DEFAULT 0,
                    auth_completed_at TIMESTAMP,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    metadata TEXT,  -- JSON field for extra data
                    UNIQUE(user_identifier, toolkit)
                )
            ''')
            
            # Create indexes for faster queries
            cursor.execute('''
                CREATE INDEX IF NOT EXISTS idx_user_identifier 
                ON user_mcp_connections(user_identifier)
            ''')
            
            cursor.execute('''
                CREATE INDEX IF NOT EXISTS idx_mcp_server_id 
                ON user_mcp_connections(mcp_server_id)
            ''')
            
            # Analytics table for tracking usage
            cursor.execute('''
                CREATE TABLE IF NOT EXISTS connection_events (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_identifier TEXT NOT NULL,
                    toolkit TEXT NOT NULL,
                    event_type TEXT NOT NULL,  -- 'initiated', 'authenticated', 'accessed'
                    mcp_server_id TEXT,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    metadata TEXT
                )
            ''')
            
            logger.info("Database initialized successfully")
    
    def get_or_create_user_identifier(self, email: Optional[str] = None) -> tuple[str, str]:
        """
        Get or create a user identifier.
        Returns (identifier, user_type)
        """
        if email and email.strip() and email != "free-user":
            # Normalize email
            normalized = email.strip().lower()
            return (normalized, "email")
        else:
            # Generate anonymous identifier
            # Use timestamp + random component for uniqueness
            import uuid
            anon_id = f"anon_{uuid.uuid4().hex[:12]}"
            return (anon_id, "anonymous")
    
    def save_user_connection(
        self,
        user_identifier: str,
        user_type: str,
        toolkit: str,
        mcp_server_id: str,
        connection_id: Optional[str] = None,
        auth_url: Optional[str] = None,
        metadata: Optional[Dict] = None
    ) -> bool:
        """Save or update a user's MCP connection."""
        try:
            with self.get_connection() as conn:
                cursor = conn.cursor()
                
                # Check if connection exists
                cursor.execute('''
                    SELECT id FROM user_mcp_connections 
                    WHERE user_identifier = ? AND toolkit = ?
                ''', (user_identifier, toolkit))
                
                existing = cursor.fetchone()
                
                if existing:
                    # Update existing
                    cursor.execute('''
                        UPDATE user_mcp_connections
                        SET mcp_server_id = ?, 
                            connection_id = ?,
                            auth_url = ?,
                            updated_at = CURRENT_TIMESTAMP,
                            metadata = ?
                        WHERE user_identifier = ? AND toolkit = ?
                    ''', (
                        mcp_server_id,
                        connection_id,
                        auth_url,
                        json.dumps(metadata) if metadata else None,
                        user_identifier,
                        toolkit
                    ))
                    logger.info(f"Updated connection for {user_identifier} - {toolkit}")
                else:
                    # Insert new
                    cursor.execute('''
                        INSERT INTO user_mcp_connections 
                        (user_identifier, user_type, toolkit, mcp_server_id, 
                         connection_id, auth_url, metadata)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                    ''', (
                        user_identifier,
                        user_type,
                        toolkit,
                        mcp_server_id,
                        connection_id,
                        auth_url,
                        json.dumps(metadata) if metadata else None
                    ))
                    logger.info(f"Created new connection for {user_identifier} - {toolkit}")
                
                # Log event
                self.log_event(user_identifier, toolkit, "initiated", mcp_server_id)
                
                return True
                
        except Exception as e:
            logger.error(f"Error saving connection: {e}")
            return False
    
    def mark_auth_completed(self, user_identifier: str, toolkit: str) -> bool:
        """Mark a connection as authenticated."""
        try:
            with self.get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute('''
                    UPDATE user_mcp_connections
                    SET auth_completed = 1,
                        auth_completed_at = CURRENT_TIMESTAMP,
                        updated_at = CURRENT_TIMESTAMP
                    WHERE user_identifier = ? AND toolkit = ?
                ''', (user_identifier, toolkit))
                
                # Log event
                self.log_event(user_identifier, toolkit, "authenticated")
                
                return cursor.rowcount > 0
        except Exception as e:
            logger.error(f"Error marking auth completed: {e}")
            return False
    
    def get_user_connection(self, user_identifier: str, toolkit: str) -> Optional[Dict]:
        """Get a specific connection for a user."""
        try:
            with self.get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute('''
                    SELECT * FROM user_mcp_connections
                    WHERE user_identifier = ? AND toolkit = ?
                ''', (user_identifier, toolkit))
                
                row = cursor.fetchone()
                if row:
                    return dict(row)
                return None
        except Exception as e:
            logger.error(f"Error getting connection: {e}")
            return None
    
    def get_user_connections(self, user_identifier: str, authenticated_only: bool = False) -> List[Dict]:
        """Get all connections for a user."""
        try:
            with self.get_connection() as conn:
                cursor = conn.cursor()
                
                query = '''
                    SELECT * FROM user_mcp_connections
                    WHERE user_identifier = ?
                '''
                
                if authenticated_only:
                    query += ' AND auth_completed = 1'
                
                query += ' ORDER BY created_at DESC'
                
                cursor.execute(query, (user_identifier,))
                
                rows = cursor.fetchall()
                return [dict(row) for row in rows]
        except Exception as e:
            logger.error(f"Error getting connections: {e}")
            return []
    
    def get_connection_by_server_id(self, mcp_server_id: str) -> Optional[Dict]:
        """Get connection details by MCP server ID."""
        try:
            with self.get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute('''
                    SELECT * FROM user_mcp_connections
                    WHERE mcp_server_id = ?
                ''', (mcp_server_id,))
                
                row = cursor.fetchone()
                if row:
                    return dict(row)
                return None
        except Exception as e:
            logger.error(f"Error getting connection by server ID: {e}")
            return None
    
    def log_event(
        self,
        user_identifier: str,
        toolkit: str,
        event_type: str,
        mcp_server_id: Optional[str] = None,
        metadata: Optional[Dict] = None
    ):
        """Log an event for analytics."""
        try:
            with self.get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute('''
                    INSERT INTO connection_events 
                    (user_identifier, toolkit, event_type, mcp_server_id, metadata)
                    VALUES (?, ?, ?, ?, ?)
                ''', (
                    user_identifier,
                    toolkit,
                    event_type,
                    mcp_server_id,
                    json.dumps(metadata) if metadata else None
                ))
        except Exception as e:
            logger.error(f"Error logging event: {e}")
    
    def get_user_stats(self, user_identifier: str) -> Dict:
        """Get statistics for a user."""
        try:
            with self.get_connection() as conn:
                cursor = conn.cursor()
                
                # Count connections
                cursor.execute('''
                    SELECT 
                        COUNT(*) as total_connections,
                        SUM(auth_completed) as authenticated_connections
                    FROM user_mcp_connections
                    WHERE user_identifier = ?
                ''', (user_identifier,))
                
                stats = dict(cursor.fetchone())
                
                # Get toolkits
                cursor.execute('''
                    SELECT toolkit, auth_completed
                    FROM user_mcp_connections
                    WHERE user_identifier = ?
                    ORDER BY created_at DESC
                ''', (user_identifier,))
                
                stats['toolkits'] = [
                    {'toolkit': row['toolkit'], 'authenticated': bool(row['auth_completed'])}
                    for row in cursor.fetchall()
                ]
                
                return stats
        except Exception as e:
            logger.error(f"Error getting user stats: {e}")
            return {'total_connections': 0, 'authenticated_connections': 0, 'toolkits': []}
    
    def cleanup_anonymous_users(self, days_old: int = 30) -> int:
        """Clean up old anonymous user data."""
        try:
            with self.get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute('''
                    DELETE FROM user_mcp_connections
                    WHERE user_type = 'anonymous'
                    AND created_at < datetime('now', '-' || ? || ' days')
                    AND auth_completed = 0
                ''', (days_old,))
                
                deleted = cursor.rowcount
                logger.info(f"Cleaned up {deleted} old anonymous connections")
                return deleted
        except Exception as e:
            logger.error(f"Error cleaning up: {e}")
            return 0
    
    def migrate_anonymous_to_email(self, anon_id: str, email: str) -> bool:
        """Migrate anonymous user data to email user."""
        try:
            with self.get_connection() as conn:
                cursor = conn.cursor()
                
                normalized_email = email.strip().lower()
                
                # Check for conflicts
                cursor.execute('''
                    SELECT toolkit FROM user_mcp_connections
                    WHERE user_identifier = ?
                ''', (normalized_email,))
                
                existing_toolkits = {row[0] for row in cursor.fetchall()}
                
                # Get anonymous connections
                cursor.execute('''
                    SELECT toolkit FROM user_mcp_connections
                    WHERE user_identifier = ?
                ''', (anon_id,))
                
                anon_toolkits = {row[0] for row in cursor.fetchall()}
                
                # Check for conflicts
                conflicts = existing_toolkits & anon_toolkits
                if conflicts:
                    logger.warning(f"Conflicts found for toolkits: {conflicts}")
                    # Only migrate non-conflicting ones
                    safe_toolkits = anon_toolkits - conflicts
                    if safe_toolkits:
                        cursor.execute('''
                            UPDATE user_mcp_connections
                            SET user_identifier = ?, user_type = 'email'
                            WHERE user_identifier = ? AND toolkit IN ({})
                        '''.format(','.join(['?'] * len(safe_toolkits))),
                        (normalized_email, anon_id, *safe_toolkits))
                else:
                    # No conflicts, migrate all
                    cursor.execute('''
                        UPDATE user_mcp_connections
                        SET user_identifier = ?, user_type = 'email'
                        WHERE user_identifier = ?
                    ''', (normalized_email, anon_id))
                
                logger.info(f"Migrated {anon_id} to {normalized_email}")
                return True
        except Exception as e:
            logger.error(f"Error migrating user: {e}")
            return False

# Global database instance
db = UserMCPDatabase()