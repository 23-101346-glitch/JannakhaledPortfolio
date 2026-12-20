import { forwardRef } from 'react';
import { useHref } from 'react-router-dom';
import { useTransitionNav } from '../PageTransition/PageTransition.jsx';

// An internal link that travels with a page transition.
//  expand – the element inside marked [data-expand] (an image) grows into the next page.
//           Pass the next page's background colour as `expandBg`. `getExpandEl` can supply
//           the image from elsewhere (e.g. a hover preview).
const TLink = forwardRef(function TLink({ to, label, expand, expandBg, getExpandEl, onClick, children, ...rest }, ref) {
  const { go } = useTransitionNav();
  const href = useHref(to.split('#')[0] || '/') + (to.includes('#') ? `#${to.split('#')[1]}` : '');

  const handleClick = (e) => {
    onClick?.(e);
    if (e.defaultPrevented) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    let from;
    if (expand) {
      let media = e.currentTarget.querySelector('[data-expand]');
      if (media && media.getBoundingClientRect().width < 2) media = null;
      if (!media && getExpandEl) {
        media = getExpandEl();
        if (media && media.getBoundingClientRect().width < 2) media = null;
      }
      if (media) {
        const src = media.currentSrc || media.src || media.dataset.src;
        if (src) from = { src, rect: media.getBoundingClientRect(), bg: expandBg };
      }
    }
    go(to, { label, from });
  };

  return (
    <a ref={ref} href={href} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
});

export default TLink;
