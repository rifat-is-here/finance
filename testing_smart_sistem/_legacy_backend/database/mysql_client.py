import mysql.connector

def get_mysql():
    return mysql.connector.connect(
        host="localhost",
        user="root",
        password="",
        database="koperasi"
    )
