"use client";

type FAQ = {
  question: string;
  answer: string;
};

type Props = {
  ingredients: string;
  setIngredients: (value: string) => void;
  directions: string;
  setDirections: (value: string) => void;
  precautions: string;
  setPrecautions: (value: string) => void;
  manufacturer: string;
  setManufacturer: (value: string) => void;
  faqs: FAQ[];
  setFaqs: (value: FAQ[]) => void;
};

const inputClass =
  "mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#25BDB8]";

export default function ProductTrustFields(props: Props) {
  function updateFAQ(index: number, field: keyof FAQ, value: string) {
    props.setFaqs(
      props.faqs.map((faq, i) =>
        i === index ? { ...faq, [field]: value } : faq
      )
    );
  }

  return (
    <section className="rounded-2xl border border-[#25BDB8]/20 bg-white p-6 space-y-5">
      <div>
        <h2 className="text-lg font-semibold">Product Information & Trust</h2>
        <p className="mt-1 text-sm text-gray-500">
          Add accurate product details to help customers make informed decisions.
          Leave any section blank if the information is unavailable.
        </p>
      </div>

      <div>
        <label className="text-sm font-medium">Ingredients / Composition</label>
        <textarea
          value={props.ingredients}
          onChange={(e) => props.setIngredients(e.target.value)}
          maxLength={10000}
          rows={4}
          placeholder="List the ingredients or product composition as shown on the packaging."
          className={inputClass}
        />
      </div>

      <div>
        <label className="text-sm font-medium">Directions for Use</label>
        <textarea
          value={props.directions}
          onChange={(e) => props.setDirections(e.target.value)}
          maxLength={10000}
          rows={4}
          placeholder="Enter the manufacturer's instructions for use."
          className={inputClass}
        />
      </div>

      <div>
        <label className="text-sm font-medium">Precautions & Warnings</label>
        <textarea
          value={props.precautions}
          onChange={(e) => props.setPrecautions(e.target.value)}
          maxLength={10000}
          rows={4}
          placeholder="Enter applicable warnings, precautions and storage information."
          className={inputClass}
        />
      </div>

      <div>
        <label className="text-sm font-medium">Manufacturer</label>
        <input
          value={props.manufacturer}
          onChange={(e) => props.setManufacturer(e.target.value)}
          maxLength={300}
          placeholder="Manufacturer or brand owner"
          className={inputClass}
        />
      </div>

      <div className="border-t border-gray-100 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold">Frequently Asked Questions</h3>
            <p className="mt-1 text-xs text-gray-500">
              Add answers to common customer questions about this product.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              props.setFaqs([...props.faqs, { question: "", answer: "" }])
            }
            disabled={props.faqs.length >= 30}
            className="rounded-xl bg-[#25BDB8]/10 px-4 py-2 text-sm font-semibold text-[#168F8B] disabled:opacity-40"
          >
            + Add question
          </button>
        </div>

        {props.faqs.length === 0 ? (
          <p className="mt-4 rounded-xl bg-gray-50 p-4 text-sm text-gray-500">
            No questions added. FAQs are optional.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {props.faqs.map((faq, index) => (
              <div key={index} className="rounded-xl border border-gray-200 p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold">Question {index + 1}</p>
                  <button
                    type="button"
                    onClick={() =>
                      props.setFaqs(props.faqs.filter((_, i) => i !== index))
                    }
                    className="text-xs font-medium text-red-600"
                  >
                    Remove
                  </button>
                </div>
                <label className="text-xs font-medium text-gray-600">
                  Question
                </label>
                <input
                  value={faq.question}
                  onChange={(e) => updateFAQ(index, "question", e.target.value)}
                  maxLength={300}
                  placeholder="Enter a customer question"
                  className={inputClass}
                />
                <label className="mt-4 block text-xs font-medium text-gray-600">
                  Answer
                </label>
                <textarea
                  value={faq.answer}
                  onChange={(e) => updateFAQ(index, "answer", e.target.value)}
                  maxLength={3000}
                  rows={3}
                  placeholder="Enter a clear and accurate answer"
                  className={inputClass}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
