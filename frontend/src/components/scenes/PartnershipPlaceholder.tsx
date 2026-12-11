/**
 * Stand-in for the partnership scene while its chunk loads (RF-15): the same
 * bar, legend and stage ratio, so the header does not change size when the
 * scene arrives.
 */
export default function PartnershipPlaceholder() {
  return (
    <div className="ps ps-placeholder" aria-hidden="true">
      <div className="ps-bar" />
      <div className="ps-legend" />
      <div className="ps-stage" />
    </div>
  );
}
