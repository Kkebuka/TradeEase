import { useMemo, useState } from 'react';
import { recalculateSessionItems } from '../utils/calculator';
import { formatNaira, formatUSD } from '../utils/helpers';
import NumericInput from './NumericInput';

const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0);
const formatCbm = (value) => Number(value.toFixed(3)).toLocaleString('en-US', { maximumFractionDigits: 3 });

// Check-and-price screen shown after a packing list is read and before its
// products join the shipment.
export default function ImportReview({ draft, constants, existingItems, onConfirm, onCancel }) {
  const { products, skipped, warnings, fileName } = draft;
  const [markup, setMarkup] = useState('');
  // Prices typed by hand, by item id. These win over the markup.
  const [typedPrices, setTypedPrices] = useState({});
  const [showErrors, setShowErrors] = useState(false);

  const costed = useMemo(() => recalculateSessionItems(constants, products), [constants, products]);

  const priceFor = (item) => {
    if (typedPrices[item.id] !== undefined) return typedPrices[item.id];
    if (markup === '') return '';
    return Math.ceil(item.result.costPerPiece * (1 + Number(markup) / 100));
  };

  const priced = recalculateSessionItems(
    constants,
    costed.map((item) => ({ ...item, pricing: { sellingPricePerPiece: Number(priceFor(item)) || 0 } })),
  );
  const unpricedCount = priced.filter((item) => item.pricing.sellingPricePerPiece <= 0).length;
  const totalCost = priced.reduce((total, item) => total + item.result.totalCartonCost, 0);
  const totalProfit = priced.reduce((total, item) => total + item.pricing.profitPerCarton, 0);

  const fileCbm = sum(products, 'cartonCBM');
  const combinedCbm = fileCbm + sum(existingItems, 'cartonCBM');
  const containerCbm = Number(constants.containerCBM);
  const existingNames = new Set(existingItems.map((item) => item.itemName));
  const repeatedCount = products.filter((item) => existingNames.has(item.itemName)).length;

  const notes = [...warnings];
  if (combinedCbm > containerCbm + 0.0005) {
    notes.push(`These products take up ${formatCbm(combinedCbm)} CBM, more than your ${formatCbm(containerCbm)} CBM container.`);
  }
  if (repeatedCount) {
    notes.push(`${repeatedCount} of these products ${repeatedCount === 1 ? 'is' : 'are'} already in this shipment and will be added again.`);
  }

  const confirm = () => {
    if (unpricedCount) {
      setShowErrors(true);
      return;
    }
    onConfirm(priced);
  };

  return (
    <section className="card stack">
      <div>
        <h3>Check your products</h3>
        <small className="muted import-file-name">{fileName}</small>
      </div>

      <div className="card dark-paper import-facts">
        <div><small className="muted">Products</small><strong>{products.length}</strong></div>
        <div><small className="muted">Cartons</small><strong>{sum(products, 'cartonCount').toLocaleString('en-US')}</strong></div>
        <div><small className="muted">Total CBM</small><strong>{formatCbm(fileCbm)}</strong></div>
        <div><small className="muted">Goods value</small><strong>{formatUSD(sum(products, 'cartonPriceUSD'))}</strong></div>
      </div>

      {notes.map((note) => <small key={note} className="import-note">{note}</small>)}

      {skipped.length ? (
        <div className="import-note">
          <strong>{skipped.length} {skipped.length === 1 ? 'row' : 'rows'} can't be added</strong>
          {skipped.map((row) => (
            <small key={row.row}>Row {row.row}{row.name ? ` (${row.name})` : ''}: {row.reason}</small>
          ))}
        </div>
      ) : null}

      {products.length ? (
        <>
          <div className="field">
            <label className="field-label">Markup on cost (%)</label>
            <NumericInput value={markup} allowDecimal placeholder="e.g. 30" onValueChange={setMarkup} />
            <small className="muted">Fills in every selling price below. Prices you type yourself stay as they are.</small>
          </div>

          <div className="import-list">
            {costed.map((item, index) => {
              const price = priceFor(item);
              const { profitPerPiece, sellingPricePerPiece } = priced[index].pricing;
              return (
                <div key={item.id} className="import-row">
                  <div className="import-row-info">
                    <strong>{index + 1}. {item.itemName}</strong>
                    <small className="muted">
                      {item.quantityPerCarton.toLocaleString('en-US')} pcs
                      {item.cartonCount > 1 ? ` in ${item.cartonCount} cartons` : ''} · Cost/Piece: {formatNaira(item.result.costPerPiece)}
                    </small>
                    {sellingPricePerPiece > 0 ? (
                      <small className={profitPerPiece < 0 ? 'error' : 'muted'}>
                        {profitPerPiece < 0 ? 'Loss' : 'Profit'}/Piece: {formatNaira(Math.abs(profitPerPiece))}
                      </small>
                    ) : showErrors ? <small className="error">Enter a selling price</small> : null}
                  </div>
                  <label className="import-price">
                    <small className="muted">Sell at (₦)</small>
                    <NumericInput
                      value={price}
                      allowDecimal
                      onValueChange={(value) => setTypedPrices((prev) => ({ ...prev, [item.id]: value }))}
                    />
                  </label>
                </div>
              );
            })}
          </div>

          <div className="row-between">
            <span>Total cost</span>
            <strong className="money">{formatNaira(totalCost)}</strong>
          </div>
          {unpricedCount ? null : (
            <div className="row-between">
              <span>{totalProfit < 0 ? 'Total loss' : 'Total profit'}</span>
              <strong className="money">{formatNaira(Math.abs(totalProfit))}</strong>
            </div>
          )}

          {showErrors && unpricedCount ? (
            <small className="error" role="alert">
              {unpricedCount} {unpricedCount === 1 ? 'product needs' : 'products need'} a selling price. Enter a markup or type the price.
            </small>
          ) : null}
          <button className="btn btn-primary" onClick={confirm}>
            Add {products.length} {products.length === 1 ? 'Product' : 'Products'} →
          </button>
        </>
      ) : null}
      <button className="btn btn-secondary" onClick={onCancel}>Cancel</button>
    </section>
  );
}
