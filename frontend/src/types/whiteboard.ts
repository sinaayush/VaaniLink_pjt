export interface WhiteboardState {
  elements: any[];
  appState: any;
  files: any;
}

export interface WhiteboardResponse {
  elements: any[];
  appState: any;
  files: any;
  last_modified: string;
  modified_by: string;
}

export interface WSMessage {
  action: string;
  data?: any;
  _from?: string;
  _timestamp?: string;
}
