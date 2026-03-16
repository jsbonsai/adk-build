#!/usr/bin/env python3
"""
Diagnostic script to understand the current state of connections
"""

import sqlite3
import json
from datetime import datetime

def diagnose_database():
    """Analyze the current database state."""
    print("="*80)
    print("COMPOSIO DATABASE DIAGNOSTIC")
    print("="*80)
    
    conn = sqlite3.connect('composio_users.db')
    cursor = conn.cursor()
    
    # Get all connections
    cursor.execute('''
        SELECT 
            user_identifier, 
            toolkit, 
            mcp_server_id, 
            auth_completed,
            created_at,
            oauth_completed_at
        FROM user_mcp_connections
        ORDER BY created_at DESC
    ''')
    
    connections = cursor.fetchall()
    
    print(f"\nTotal Connections: {len(connections)}")
    print("-"*80)
    
    # Group by MCP server
    servers = {}
    for conn in connections:
        user, toolkit, server_id, auth_done, created, oauth_completed = conn
        if server_id not in servers:
            servers[server_id] = []
        servers[server_id].append({
            'user': user,
            'toolkit': toolkit,
            'auth_completed': bool(auth_done),
            'created': created,
            'oauth_completed': oauth_completed
        })
    
    # Check for problematic patterns
    problems = []
    
    for server_id, users in servers.items():
        if len(users) > 1:
            # Multiple users using same MCP server - PROBLEM!
            problems.append({
                'type': 'SHARED_MCP_SERVER',
                'server_id': server_id,
                'users': users
            })
            
        # Check for mixed OAuth states
        unique_users = set(u['user'] for u in users)
        if len(unique_users) > 1:
            problems.append({
                'type': 'MULTIPLE_USERS_SAME_SERVER',
                'server_id': server_id,
                'users': list(unique_users)
            })
    
    # Print problems
    if problems:
        print("\n⚠️  PROBLEMS DETECTED:")
        print("-"*80)
        for problem in problems:
            if problem['type'] == 'SHARED_MCP_SERVER':
                print(f"\n❌ MCP Server {problem['server_id'][:8]}... is shared by multiple entries:")
                for user in problem['users']:
                    print(f"   - {user['user']} ({user['toolkit']}) - Auth: {user['auth_completed']}")
            elif problem['type'] == 'MULTIPLE_USERS_SAME_SERVER':
                print(f"\n❌ MCP Server {problem['server_id'][:8]}... has multiple user emails:")
                print(f"   Users: {', '.join(problem['users'])}")
    else:
        print("\n✅ No obvious problems detected")
    
    # Show recent connections
    print("\n📊 Recent Connections (Last 10):")
    print("-"*80)
    print(f"{'User Email':<30} {'Toolkit':<15} {'MCP Server':<20} {'Auth':<6} {'Created'}")
    print("-"*80)
    
    for conn in connections[:10]:
        user, toolkit, server_id, auth_done, created, _ = conn
        auth_status = "✅" if auth_done else "❌"
        print(f"{user:<30} {toolkit:<15} {server_id[:16]+'...':<20} {auth_status:<6} {created}")
    
    # Recommendations
    print("\n💡 RECOMMENDATIONS:")
    print("-"*80)
    print("1. Each email should have its own MCP server per toolkit")
    print("2. Never reuse MCP server IDs across different emails")
    print("3. The user_id in URL must match the email used during OAuth")
    print("4. If confused, create fresh test users with clean emails")
    
    # Check for your specific case
    print("\n🔍 Checking your Google Docs server (6027fc62-acf2-45d7-ad4f-80693010126f):")
    cursor.execute('''
        SELECT user_identifier, auth_completed, oauth_completed_at
        FROM user_mcp_connections
        WHERE mcp_server_id = ?
    ''', ('6027fc62-acf2-45d7-ad4f-80693010126f',))
    
    results = cursor.fetchall()
    if results:
        for user, auth_done, oauth_time in results:
            print(f"   User: {user}, Auth: {'✅' if auth_done else '❌'}, OAuth: {oauth_time or 'Never'}")
        
        if len(set(r[0] for r in results)) > 1:
            print("   ⚠️  PROBLEM: Multiple users on same server!")
            print("   Solution: Create separate MCP servers for each email")
    else:
        print("   Not found in local database")
    
    conn.close()

if __name__ == "__main__":
    diagnose_database()