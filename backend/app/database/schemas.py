from typing import Literal

from pydantic import BaseModel


class SaveResponseRequest(BaseModel):
    campaign_name: str
    content: str
    file_name: str  # stem only, no extension
    folder_path: str = ""  # empty = campaign root

class CopyRequest(BaseModel):
    path: str

class MoveRequest(BaseModel):
    source_path: str
    target_folder: str  # must be a folder path

class RenameRequest(BaseModel):
    path: str
    new_name: str  # stem only, extension is preserved from original

class ChatMessage(BaseModel):
    role: str
    content: str

class DMAssistantRequest(BaseModel):
    messages: list[ChatMessage]
    instructions: str
    campaign_name: str = ""  # its notes are searched for each question (app/rag); "" = no campaign


class UpdateFileRequest(BaseModel):
    path: str
    content: str

class CreateFileRequest(BaseModel):
    campaign_name: str
    file_name: str
    path: str

class DeleteFileRequest(BaseModel):
    file_name: str
    path: str

class CharacterIn(BaseModel):
    name : str

class QueryRequest(BaseModel):
    question: str

class DictData(BaseModel):
    form_data : dict


# ---------- combat (characters are found by their database id) ----------

class HealthData(BaseModel):
    value: int
    char_id: int

class TakeRestData(BaseModel):
    rest_type: Literal["short", "long"]
    char_id: int

class TakeRestAllData(BaseModel):
    rest_type: Literal["short", "long"]
    char_ids: list[int]

class GrantExperienceAll(BaseModel):
    delta: int


class MinionEffects(BaseModel):
    minion_effects: list
    target_ac: int
    target_save_mod: int
    target_roll_type: str
    minions_roll_type: str

class ImportMinion(BaseModel):
    data: dict