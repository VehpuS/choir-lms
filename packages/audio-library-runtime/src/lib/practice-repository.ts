import type {
  CompositeTrack,
  DriveAudioSource,
  LibrarySheetMusic,
  NamedLoop,
  Playlist,
  RehearsalLibraryFileLinkNode,
  RehearsalLibraryFileTree,
  RehearsalLibraryFolderNode,
} from '@org/audio-library-models';

export type PracticeRepository = {
  listSources(ownerId: string): Promise<DriveAudioSource[]>;
  saveSource(
    ownerId: string,
    source: DriveAudioSource,
    options?: { fileLink?: RehearsalLibraryFileLinkNode },
  ): Promise<DriveAudioSource[]>;
  deleteSource(ownerId: string, sourceId: string): Promise<DriveAudioSource[]>;
  listComposites(ownerId: string): Promise<CompositeTrack[]>;
  /** Removes the composite record; its stems stay in the library as tracks. */
  deleteComposite(
    ownerId: string,
    compositeId: string,
  ): Promise<CompositeTrack[]>;
  listLoops(ownerId: string): Promise<NamedLoop[]>;
  saveLoop(loop: NamedLoop): Promise<NamedLoop[]>;
  deleteLoop(ownerId: string, loopId: string): Promise<NamedLoop[]>;
  listPlaylists(ownerId: string): Promise<Playlist[]>;
  savePlaylist(playlist: Playlist): Promise<Playlist[]>;
  deletePlaylist(ownerId: string, playlistId: string): Promise<Playlist[]>;
  /** Sheet music saved as library files, apart from what tracks link to. */
  listSheetMusic(ownerId: string): Promise<LibrarySheetMusic[]>;
  /** Removes the saved record; the file and any links on tracks stay. */
  deleteSheetMusic(
    ownerId: string,
    sheetMusicId: string,
  ): Promise<LibrarySheetMusic[]>;
  listLibraryFileTree(ownerId: string): Promise<RehearsalLibraryFileTree>;
  saveLibraryFolderNode(
    ownerId: string,
    folder: RehearsalLibraryFolderNode,
  ): Promise<RehearsalLibraryFileTree>;
  saveLibraryFileLink(
    ownerId: string,
    fileLink: RehearsalLibraryFileLinkNode,
  ): Promise<RehearsalLibraryFileTree>;
  deleteLibraryFileLink(
    ownerId: string,
    fileLinkId: string,
  ): Promise<RehearsalLibraryFileTree>;
  deleteLibraryFolderNode(
    ownerId: string,
    folderId: string,
  ): Promise<RehearsalLibraryFileTree>;
};
