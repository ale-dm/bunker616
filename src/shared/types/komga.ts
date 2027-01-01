export type ServerAuthType = 'basic' | 'apiKey';

interface ServerCredentialsBase {
  baseUrl: string;
  // Segunda dirección del mismo servidor (por ejemplo, la de casa y la de
  // fuera). Opcional: los perfiles antiguos no la tienen.
  altBaseUrl?: string;
  // Correo que devuelve Komga al validar el perfil; sirve para mostrar y
  // distinguir servidores con clave sin guardar datos sensibles fuera del
  // Keychain. Los perfiles antiguos no lo tienen.
  accountEmail?: string;
  // Id del usuario de Komga con el que se validó el perfil; sirve para
  // confirmar en cada dirección que es el mismo servidor. Opcional en los
  // perfiles antiguos.
  accountUserId?: string;
}

// Los perfiles guardados antes de #92 no traen `authType`: son de usuario y
// contraseña y se siguen leyendo tal cual.
export interface BasicServerCredentials extends ServerCredentialsBase {
  authType?: 'basic';
  email: string;
  password: string;
}

export interface ApiKeyServerCredentials extends ServerCredentialsBase {
  authType: 'apiKey';
  apiKey: string;
}

export type ServerCredentials = BasicServerCredentials | ApiKeyServerCredentials;

export type ServerProfile = ServerCredentials & {
  id: string;
};

export interface Page<T> {
  content: T[];
  totalPages: number;
  totalElements: number;
  number: number; // current page, zero-based
  size: number;
  first: boolean;
  last: boolean;
}

export interface Library {
  id: string;
  name: string;
  root: string;
}

export interface ReadProgress {
  page: number;
  completed: boolean;
  readDate?: string;
}

export interface Author {
  name: string;
  role: string;
}

export interface NotableEntity {
  kind: string;
  name: string;
}

export interface Series {
  id: string;
  libraryId: string;
  name: string;
  booksCount: number;
  booksReadCount: number;
  booksUnreadCount: number;
  booksInProgressCount: number;
  booksMetadata?: {
    tags?: string[];
  };
  metadata: {
    title: string;
    summary?: string;
    status?: string;
    genres?: string[];
    publisher?: string;
    ageRating?: number | null;
    language?: string;
    tags?: string[];
  };
}

export interface BookPage {
  number: number; // 1-based
  fileName: string;
  mediaType: string;
  width?: number;
  height?: number;
}

export interface Book {
  id: string;
  seriesId: string;
  seriesTitle?: string;
  libraryId: string;
  name: string;
  number: number;
  oneshot?: boolean;
  created?: string;
  media: {
    status: string;
    pagesCount: number;
  };
  metadata: {
    title: string;
    number: string;
    numberSort?: number;
    releaseDate?: string;
    summary?: string;
    authors?: Author[];
    tags?: string[];
    publisher?: string;
    isbn?: string;
    notableEntities?: NotableEntity[];
    links?: { label: string; url?: string }[];
  };
  readProgress?: ReadProgress;
}

export interface Collection {
  id: string;
  name: string;
  ordered: boolean;
  seriesIds: string[];
  createdDate?: string;
  lastModifiedDate?: string;
  filtered?: boolean;
}

export interface ReadList {
  id: string;
  name: string;
  summary?: string;
  ordered: boolean;
  bookIds: string[];
  createdDate?: string;
  lastModifiedDate?: string;
  filtered?: boolean;
}

export interface ThumbnailPoster {
  id: string;
  selected?: boolean;
}

export interface UserInfo {
  id: string;
  email: string;
  roles: string[];
}
