import sqlite3
import base64
import os
import sys

# Paths
vscdb_path = r"C:\Users\a c e r\AppData\Roaming\Antigravity IDE\User\globalStorage\state.vscdb"
backup_path = vscdb_path + ".bak"

def encode_varint(val):
    buf = bytearray()
    while True:
        towrite = val & 0x7f
        val >>= 7
        if val:
            buf.append(towrite | 0x80)
        else:
            buf.append(towrite)
            break
    return bytes(buf)

def encode_field(tag, wire_type, value):
    header = encode_varint((tag << 3) | wire_type)
    if wire_type == 0: # Varint
        return header + encode_varint(value)
    elif wire_type == 2: # Length-delimited
        return header + encode_varint(len(value)) + value
    elif wire_type == 1: # 64-bit
        return header + value.to_bytes(8, 'little')
    elif wire_type == 5: # 32-bit
        return header + value.to_bytes(4, 'little')
    raise ValueError(f"Unknown wire type: {wire_type}")

def encode_timestamp(seconds, nanos):
    return encode_field(1, 0, seconds) + encode_field(2, 0, nanos)

def main():
    print("=" * 60)
    print("      RESTORE CONVERSATION HISTORY TO ANTIGRAVITY IDE")
    print("=" * 60)
    
    if not os.path.exists(vscdb_path):
        print(f"ERROR: state.vscdb not found at: {vscdb_path}")
        print("Please make sure Antigravity IDE is installed and has been run.")
        return
        
    # Check if DB is locked
    # We should ask the user to close the IDE first
    print("\nIMPORTANT: Please CLOSE your Antigravity IDE before continuing.")
    print("Press ENTER once you have closed the Antigravity IDE app...")
    input()

    # Backup the database
    try:
        if os.path.exists(vscdb_path):
            import shutil
            shutil.copy2(vscdb_path, backup_path)
            print(f"Created backup of database to: {backup_path}")
    except Exception as e:
        print(f"ERROR creating backup: {e}")
        print("Please close any application using the database and try again.")
        return

    try:
        conn = sqlite3.connect(vscdb_path)
        cursor = conn.cursor()
        
        # Read the current summaries
        key = 'antigravityUnifiedStateSync.trajectorySummaries'
        cursor.execute("SELECT value FROM ItemTable WHERE key = ?;", (key,))
        row = cursor.fetchone()
        
        if not row:
            print("ERROR: antigravityUnifiedStateSync.trajectorySummaries key not found in state.vscdb.")
            conn.close()
            return
            
        current_b64 = row[0]
        data = base64.b64decode(current_b64)
        
        # Check if conversation already exists in data
        target_conv_id = "a515dc9f-6b02-4f9b-ab09-e55b8431aa94"
        if target_conv_id.encode('utf-8') in data:
            print(f"\nINFO: Conversation {target_conv_id} is already in the summaries database.")
            print("No changes made. You can open the IDE now.")
            conn.close()
            return
            
        print("Injecting conversation metadata...")
        
        # Construct the inner metadata
        title = "Dokumentasi Analisis Sistem dan Database"
        trajectory_id = "9ad59f9c-490b-4030-bcb0-d6fd80ef3e1c"
        workspace = b"\n file:///d:/testing_smart_sistem\x1a\x00"

        inner_data = (
            encode_field(1, 2, title.encode('utf-8')) +
            encode_field(2, 0, 37) +
            encode_field(3, 2, encode_timestamp(1780500144, 787199000)) +
            encode_field(4, 2, trajectory_id.encode('utf-8')) +
            encode_field(5, 0, 1) +
            encode_field(7, 2, encode_timestamp(1780201979, 594948000)) +
            encode_field(9, 2, workspace) +
            encode_field(10, 2, encode_timestamp(1780500144, 787199000)) +
            encode_field(15, 2, b"") +
            encode_field(16, 0, 1)
        )
        
        inner_b64 = base64.b64encode(inner_data)
        
        # Construct the outer sub-message
        outer_sub = (
            encode_field(1, 2, target_conv_id.encode('utf-8')) +
            encode_field(2, 2, encode_field(1, 2, inner_b64))
        )
        
        new_entry = encode_field(1, 2, outer_sub)
        
        # Append to the existing data
        new_data = data + new_entry
        new_b64 = base64.b64encode(new_data).decode('utf-8')
        
        # Write back to state.vscdb
        cursor.execute("UPDATE ItemTable SET value = ? WHERE key = ?;", (new_b64, key))
        conn.commit()
        print("\nSUCCESS: Conversation history successfully restored in state.vscdb!")
        print("You can now open the Antigravity IDE. The chat history should appear in the sidebar.")
        
        conn.close()
    except Exception as e:
        print(f"\nERROR modifying database: {e}")
        print("If database is locked, please double-check that you closed Antigravity IDE completely.")
        if os.path.exists(backup_path):
            import shutil
            shutil.copy2(backup_path, vscdb_path)
            print("Restored database from backup due to failure.")

if __name__ == '__main__':
    main()
