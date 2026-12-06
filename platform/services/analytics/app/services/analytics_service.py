from app.models import repository

def dashboard(): return repository.dashboard_counts()
def list_notes(): return repository.list_notes()
def create_note(data): return repository.create_note(data)
def get_note(identifier): return repository.get_note(identifier)
def update_note(identifier,data): return repository.update_note(identifier,data)
def delete_note(identifier): return repository.delete_note(identifier)
