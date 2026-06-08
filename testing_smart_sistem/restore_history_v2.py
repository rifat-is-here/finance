import sqlite3
import base64
import shutil
import os

vscdb_path = r"C:\Users\a c e r\AppData\Roaming\Antigravity IDE\User\globalStorage\state.vscdb"
backup_path = vscdb_path + ".bak"

# =============================================
# Protobuf encoding utilities
# =============================================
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

def encode_bytes_field(tag, data):
    """Encode a length-delimited field (wire type 2)."""
    header = encode_varint((tag << 3) | 2)
    return header + encode_varint(len(data)) + data

def encode_varint_field(tag, val):
    """Encode a varint field (wire type 0)."""
    header = encode_varint((tag << 3) | 0)
    return header + encode_varint(val)

def encode_timestamp_field(tag, seconds, nanos):
    """Encode a Timestamp sub-message as a bytes field."""
    ts_bytes = encode_varint_field(1, seconds) + encode_varint_field(2, nanos)
    return encode_bytes_field(tag, ts_bytes)

def encode_string_field(tag, s):
    """Encode a UTF-8 string as bytes field."""
    return encode_bytes_field(tag, s.encode('utf-8'))

# =============================================
# Parse existing protobuf entries (outer level)
# =============================================
def parse_varint(data, i):
    val = 0
    shift = 0
    while True:
        b = data[i]; i += 1
        val |= (b & 0x7f) << shift
        if not (b & 0x80): break
        shift += 7
    return val, i

def parse_fields(data):
    """Parse top-level fields from protobuf bytes."""
    fields = []
    i = 0
    while i < len(data):
        try:
            tag_byte = data[i]; i += 1
            tag = tag_byte >> 3
            wire_type = tag_byte & 0x07
            if wire_type == 0:
                val, i = parse_varint(data, i)
                fields.append((tag, 0, val))
            elif wire_type == 1:
                val = int.from_bytes(data[i:i+8], 'little'); i += 8
                fields.append((tag, 1, val))
            elif wire_type == 2:
                length, i = parse_varint(data, i)
                sub = data[i:i+length]; i += length
                fields.append((tag, 2, sub))
            elif wire_type == 5:
                val = int.from_bytes(data[i:i+4], 'little'); i += 4
                fields.append((tag, 5, val))
            else:
                break
        except:
            break
    return fields

def re_encode_fields(fields):
    """Re-encode a list of (tag, wire_type, value) back to bytes."""
    buf = b""
    for tag, wt, val in fields:
        hdr = encode_varint((tag << 3) | wt)
        if wt == 0:
            buf += hdr + encode_varint(val)
        elif wt == 1:
            buf += hdr + val.to_bytes(8, 'little')
        elif wt == 2:
            buf += hdr + encode_varint(len(val)) + val
        elif wt == 5:
            buf += hdr + val.to_bytes(4, 'little')
    return buf

# =============================================
# Build the correct metadata for a515dc9f
# Using exact same structure as working e94b379e entry
# =============================================

target_conv_id = "a515dc9f-6b02-4f9b-ab09-e55b8431aa94"
target_trajectory_id = "9ad59f9c-490b-4030-bcb0-d6fd80ef3e1c"
target_title = "Dokumentasi Analisis Sistem dan Database"
target_step_count = 37
workspace_uri = "file:///d:/testing_smart_sistem"  # NO leading space!

# Timestamps (from DB file metadata)
# DB created:      2026-05-31T02:52:59 UTC = 1780201979 seconds
# DB last modified: 2026-06-03T13:42:24 UTC ≈ 1780494144 seconds
created_sec = 1780201979
created_ns  = 594948000
modified_sec = 1780494144  
modified_ns  = 787199000

# Build workspace sub-message (Tag 9 content)
# Sub-message: field 1 = workspace URI string, field 3 = empty string
workspace_submsg = (
    encode_string_field(1, workspace_uri) +
    encode_string_field(3, "")
)

# Build inner metadata bytes (what gets base64-encoded and stored in Tag 1 of Tag 2)
inner_meta = (
    encode_string_field(1, target_title) +                            # Tag 1: title
    encode_varint_field(2, target_step_count) +                       # Tag 2: step count
    encode_timestamp_field(3, modified_sec, modified_ns) +            # Tag 3: modified time
    encode_string_field(4, target_trajectory_id) +                    # Tag 4: trajectory ID
    encode_varint_field(5, 1) +                                       # Tag 5: always 1
    encode_timestamp_field(7, created_sec, created_ns) +              # Tag 7: created time
    encode_bytes_field(9, workspace_submsg) +                         # Tag 9: workspace
    encode_timestamp_field(10, modified_sec, modified_ns) +           # Tag 10: modified time (again)
    encode_string_field(15, "") +                                     # Tag 15: empty
    encode_varint_field(16, 1)                                        # Tag 16: always 1
)

# Encode inner_meta to base64 string
inner_meta_b64 = base64.b64encode(inner_meta).decode('utf-8')

# Build Tag 2 sub-message: contains Tag 1 = base64 string of inner_meta
tag2_content = encode_string_field(1, inner_meta_b64)

# Build the outer entry sub-message: Tag 1 = conv_id, Tag 2 = tag2_content
outer_entry = (
    encode_string_field(1, target_conv_id) +
    encode_bytes_field(2, tag2_content)
)

# Wrap in outer field Tag 1
new_entry_bytes = encode_bytes_field(1, outer_entry)

# =============================================
# Read, fix, and update state.vscdb
# =============================================
print("Connecting to state.vscdb...")
conn = sqlite3.connect(vscdb_path)
cursor = conn.cursor()

key = 'antigravityUnifiedStateSync.trajectorySummaries'
cursor.execute("SELECT value FROM ItemTable WHERE key = ?;", (key,))
row = cursor.fetchone()
if not row:
    print("ERROR: Key not found!")
    conn.close()
    exit(1)

current_data = base64.b64decode(row[0])
print(f"Current data size: {len(current_data)} bytes")

# Check if target is already here (from previous attempt - remove it)
existing_fields = parse_fields(current_data)
print(f"Current number of conversation entries: {len(existing_fields)}")

# Filter out any existing entry with our target conv_id (to remove bad injection)
clean_fields = []
removed = 0
for tag, wt, val in existing_fields:
    if tag == 1 and wt == 2:
        if target_conv_id.encode('utf-8') in val:
            print(f"  Removing existing (bad) entry for {target_conv_id}")
            removed += 1
            continue
    clean_fields.append((tag, wt, val))

if removed == 0:
    print("  No existing bad entry found to remove.")

# Parse and add new entry  
new_entry_fields = parse_fields(new_entry_bytes)
clean_fields.extend(new_entry_fields)

# Re-encode everything
new_data = re_encode_fields(clean_fields)
new_b64 = base64.b64encode(new_data).decode('utf-8')

print(f"\nNew data size: {len(new_data)} bytes ({len(clean_fields)} entries)")
print(f"Writing to database...")

cursor.execute("UPDATE ItemTable SET value = ? WHERE key = ?;", (new_b64, key))
conn.commit()
conn.close()

print("\n✓ SUCCESS! History restored correctly.")
print("  → Open Antigravity IDE — the conversation should appear in the sidebar.")
print(f"\nDetails injected:")
print(f"  Conversation ID : {target_conv_id}")
print(f"  Title           : {target_title}")
print(f"  Steps           : {target_step_count}")
print(f"  Workspace       : {workspace_uri}")
