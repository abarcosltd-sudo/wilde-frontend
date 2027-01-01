/**
 * Features switched off in the product without removing their code.
 *
 * A flag here is for something built and working that is not being offered
 * yet. Deleting the code instead would mean rebuilding it to turn the feature
 * back on, and leaving it reachable would mean shipping something unready, so
 * the middle course is to stop offering it and keep it intact.
 */

/**
 * Exporting a work to PDF, Word or plain text.
 *
 * Off for now. Note that export is sold as part of Premium, so this also
 * takes the line out of the benefits list on the Premium page: advertising a
 * feature in a paid plan and then not providing it is worse than not
 * mentioning it. Turning this back on restores both the button and the line.
 */
export const EXPORT_ENABLED = false;
