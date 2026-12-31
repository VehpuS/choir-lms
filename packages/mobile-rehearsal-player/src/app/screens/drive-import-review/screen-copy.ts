export const getDriveImportReviewHeaderCopy = () => ({
  title: 'Review import',
});

export const getDriveImportReviewBasketCopy = () => ({
  getRemoveLabel: (name: string) => `Remove ${name} from selection`,
  title: 'Selected items',
});

export const getDriveImportReviewDestinationCopy = () => ({
  emptyHelper: 'Create a library folder first to choose an import destination.',
});

export const getDriveImportReviewModeCopy = () => ({
  flattenLabel: 'Flatten',
  preserveStructureLabel: 'Preserve structure',
  title: 'Folder structure',
});

export const getDriveImportReviewSummaryCopy = () => ({
  title: 'Import summary',
});

export const getDriveImportReviewSummaryStatusCopy = (
  status: 'error' | 'idle',
) => {
  switch (status) {
    case 'idle':
      return 'Choose a library destination to see the import summary.';
    case 'error':
      return 'The import review could not be prepared.';
  }
};
