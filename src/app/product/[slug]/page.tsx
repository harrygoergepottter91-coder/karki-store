
import { Suspense } from "react";
import { notFound } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import ProductDetail from "@/components/products/ProductDetail";
import { getProductBySlug } from "@/lib/products";

type ProductPageProps = {
  params: Promise<{ slug: string }>;
};

async function ProductContent({
  params,
}: ProductPageProps) {
  const { slug } = await params;

  let product;

  try {
    product = await getProductBySlug(slug);
  } catch (error) {
    console.error("Product loading error:", error);

    return (
      <main className="product-page">
        <h2>Unable to load this product</h2>
        <p>Please refresh the page and try again.</p>
      </main>
    );
  }

  if (!product) {
    notFound();
  }

  return <ProductDetail product={product} />;
}

export default function ProductPage({
  params,
}: ProductPageProps) {
  return (
    <>
      <Suspense fallback={null}>
        <Navbar />
      </Suspense>

      <Suspense
        fallback={
          <main className="product-page">
            <p>Loading product details...</p>
          </main>
        }
      >
        <ProductContent params={params} />
      </Suspense>
    </>
  );
}
