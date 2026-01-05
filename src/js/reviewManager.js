// reviewManager.js

import TomSelect from "tom-select";
import { fetchReviews } from "./dataService.js";
import { openPhotoGallery } from "./photoGallery.js";
import {
  timeAgo,
  updateActiveSortButton,
  generateStarRating,
  getReviewsLastYear,
  truncateText,
} from "./utils.js";

import shareIcon from "../assets/icons/share.svg";
import starFilled2 from "../assets/icons/starFilled2.svg";
import starGrayIcon from "../assets/icons/starGray.svg";

export class ReviewManager {
  constructor(
    containerId,
    controlsId,
    itemsPerPage = 10,
    enablePagination = false
  ) {
    this.container = document.getElementById(containerId);
    this.controls = document.getElementById(controlsId);
    this.enablePagination = enablePagination;
    this.paginationContainer = enablePagination
      ? document.createElement("div")
      : null;
    if (this.paginationContainer) {
      this.paginationContainer.classList.add("pagination");
      this.container.after(this.paginationContainer);
    }
    this.reviews = [];
    this.filteredReviews = [];
    this.currentSortOrder = "desc";
    this.currentRatingFilter = "all";
    this.currentPage = 1;
    this.itemsPerPage = itemsPerPage;
  }

  async init() {
    this.showLoader();
    try {
      this.reviews = await fetchReviews();
      this.filteredReviews = [...this.reviews];
      this.setupControls();
      this.applySortAndFilter();
    } catch (error) {
      console.error("Error in init():", error);
      this.showError("Failed to load reviews.");
      throw error; // Keep error for debugging
    } finally {
      this.hideLoader();
    }
  }

  showLoader() {
    if (this.container) {
      this.container.innerHTML = `<div class="loader">Loading...</div>`;
    }
  }

  hideLoader() {
    if (this.container) {
      // Only clear the loader, not the reviews
      const loader = this.container.querySelector(".loader");
      if (loader) {
        loader.remove();
      }
    }
  }

  showError(message) {
    if (this.container) {
      this.container.innerHTML = `<div class="error">${message}</div>`;
    }
  }

  setupControls() {
    if (this.container.id === "rv-widget-container") {
      // Off-canvas widget area: Use buttons for sorting
      const sortNewestButton = this.controls.querySelector("#sort-newest");
      const sortOldestButton = this.controls.querySelector("#sort-oldest");
      const ratingFilterSelect = this.controls.querySelector("select");

      sortNewestButton.addEventListener("click", () => {
        this.currentSortOrder = "desc"; // Newest first
        this.applySortAndFilter();
        updateActiveSortButton(sortNewestButton, sortOldestButton);
      });

      sortOldestButton.addEventListener("click", () => {
        this.currentSortOrder = "asc"; // Oldest first
        this.applySortAndFilter();
        updateActiveSortButton(sortOldestButton, sortNewestButton);
      });
      new TomSelect(ratingFilterSelect, {
        create: false,
        sortField: { field: "text", direction: "desc" },
        maxOptions: 6,
      });

      // Filtering with select dropdown
      ratingFilterSelect.addEventListener("change", (event) => {
        this.currentRatingFilter = event.target.value;
        this.applySortAndFilter();
      });
    } else {
      // Select elements for sorting and filtering
      const dateSortSelect = this.controls.querySelector(
        "select:nth-of-type(1)"
      );
      const ratingFilterSelect = this.controls.querySelector(
        "select:nth-of-type(2)"
      );

      // Set dropdowns to default values
      dateSortSelect.value = this.currentSortOrder;
      ratingFilterSelect.value = this.currentRatingFilter;

      // Initialize Tom Select on both dropdowns
      new TomSelect(dateSortSelect, {
        create: false,
        sortField: { field: "text", direction: "desc" },
        maxOptions: 6,
      });

      new TomSelect(ratingFilterSelect, {
        create: false,
        sortField: { field: "text", direction: "desc" },
        maxOptions: 6,
      });

      // Sorting by Date
      dateSortSelect.addEventListener("change", (event) => {
        this.currentSortOrder = event.target.value;
        this.applySortAndFilter();
      });

      // Filtering by Rating
      ratingFilterSelect.addEventListener("change", (event) => {
        this.currentRatingFilter = event.target.value;
        this.applySortAndFilter();
      });

      // Set the default selected value to "desc" on load
      dateSortSelect.value = "desc";

      if (this.enablePagination) {
        this.updatePagination(); // Only for review-area
      }
    }
  }

  applySortAndFilter() {
    // go to the first page
    this.currentPage = 1;
    // Apply filtering first
    this.filterReviews(this.currentRatingFilter);
    // Then apply sorting on the filtered results
    this.sortReviews(this.currentSortOrder, "date");

    // Render the results
    this.renderReviews();
    if (this.enablePagination) {
      this.updatePagination();
    }
  }

  filterReviews(rating) {
    if (rating === "all") {
      this.filteredReviews = [...this.reviews];
    } else {
      const ratingValue = parseInt(rating);
      this.filteredReviews = this.reviews.filter(
        (review) => review.rating === ratingValue
      );
    }
  }

  sortReviews(order, criteria) {
    const parseDate = (dateString) => {
      const [day, month, year] = dateString.split("/").map(Number);
      return new Date(year, month - 1, day); // JavaScript Date months are 0-indexed
    };
    this.filteredReviews.sort((a, b) => {
      if (criteria === "date") {
        const dateA = parseDate(a.purchaseDate);
        const dateB = parseDate(b.purchaseDate);
        return order === "desc" ? dateB - dateA : dateA - dateB;
      }
      return 0;
    });
  }
  renderReviews() {
    this.container.innerHTML = "";
    const startIndex = (this.currentPage - 1) * this.itemsPerPage;
    const endIndex = this.enablePagination
      ? startIndex + this.itemsPerPage
      : this.filteredReviews.length;

    const reviewsToDisplay = this.filteredReviews.slice(startIndex, endIndex);
    reviewsToDisplay.forEach((review) => {
      const reviewElement = this.createReviewElement(review);
      this.container.appendChild(reviewElement);
    });

    // display total review or filtered reviews count
    if (document.getElementById("rv-total-display-count") !== null) {
      let rvTotalDisplayCount = document.getElementById(
        "rv-total-display-count"
      );
      if (this.filteredReviews.length === this.reviews.length) {
        rvTotalDisplayCount.innerHTML = `Displaying all ${this.filteredReviews.length} reviews`;
      } else {
        rvTotalDisplayCount.innerHTML = `<strong class="inline-block mr-1">${this.filteredReviews.length}</strong> out of ${this.reviews.length} reviews`;
      }
    }
  }

  updatePagination() {
    if (!this.enablePagination) return;

    this.paginationContainer.innerHTML = "";

    const totalPages = Math.ceil(
      this.filteredReviews.length / this.itemsPerPage
    );
    for (let i = 1; i <= totalPages; i++) {
      const pageButton = document.createElement("button");
      pageButton.innerText = i;
      pageButton.classList.add("page-button");
      if (i === this.currentPage) pageButton.classList.add("active");

      pageButton.addEventListener("click", () => {
        this.currentPage = i;
        this.renderReviews();
        this.updatePagination();
        // Scroll to the review-container (parent) so filters/sort are also visible
        const containerToScroll = this.container.parentElement; // Assuming review-area is inside review-container
        if (this.enablePagination && containerToScroll) {
          containerToScroll.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        }
      });

      this.paginationContainer.appendChild(pageButton);
    }
  }

  createReviewElement(review) {
    const reviewEl = document.createElement("div");
    reviewEl.classList.add("review");
    const { text, isLong } = truncateText(review.comment);
    // --- Photo Gallery Thumbnails ---
    let galleryHtml = "";
    if (Array.isArray(review.images) && review.images.length > 0) {
      const maxThumbs = 2;
      const thumbs = review.images.slice(0, maxThumbs);
      galleryHtml += '<div class="review-gallery">';
      thumbs.forEach((img, idx) => {
        galleryHtml += `<img src="${img}" class="review-thumb" data-idx="${idx}" alt="Review photo" />`;
      });
      if (review.images.length > maxThumbs) {
        const moreCount = review.images.length - maxThumbs;
        galleryHtml += `<div class="review-thumb more-thumb" data-idx="${maxThumbs}">+${moreCount} more</div>`;
      }
      galleryHtml += "</div>";
    }

    reviewEl.innerHTML = `<div class="single-rv" >
    <div class="rv-top">
      <div class="user-part">
        <div class="user-avatar">
        ${
          review.userAvatar
            ? `<img src="${review.userAvatar}" alt="img"/>`
            : `<div class="fallback-avatar">${this.getInitials(
                review.username
              )}</div>`
        }
        </div>
        <div class="user-name">
          <h6>${review.username}</h6>
          <span class="feedback-date">${timeAgo(review.purchaseDate)}</span>
        </div>
      </div>
      <div class="purchase-date"><p>Date of purchase: ${
        review.purchaseDate
      }</p></div>
    </div>
    <div class="rv-middle">
      <div class="rating-star">${generateStarRating(review.rating)}</div>
      <span class="hr-bar"></span>
      <p class="rv-comment">${text}</p>
      ${
        isLong
          ? `<a href="#" class="read-more">Read More 
              <svg class="angle-icon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 18 18" id="angle-down">
                <path fill="#292F36" d="M2.977 6.352a.563.563 0 0 1 .796 0L9 11.58l5.227-5.228a.563.563 0 0 1 .796.796l-5.625 5.625a.56.56 0 0 1-.796 0L2.977 7.148a.56.56 0 0 1 0-.796"/>
              </svg>
             </a>`
          : ""
      }
        ${galleryHtml}
    </div>
    <div class="rv-bottom">
      <button class="btn_outline like-btn"><svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" fill="none" viewBox="0 0 20 20" id="feedback-like-button-for-feedback-652444d4e4b0413206a7d006-icon"><path stroke="#000000" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M5.834 18.333V9.167m-4.167 1.666v5.834c0 .92.746 1.666 1.667 1.666h11.188a2.5 2.5 0 0 0 2.471-2.12l.898-5.833A2.5 2.5 0 0 0 15.42 7.5H12.5a.833.833 0 0 1-.833-.833V3.72c0-1.134-.92-2.054-2.055-2.054-.27 0-.516.159-.626.406L6.054 8.672a.83.83 0 0 1-.762.495H3.334c-.92 0-1.667.746-1.667 1.666"></path></svg><span class="${
        review.liked > 0 ? "ml-10" : ""
      }">${review.liked == 0 ? "" : review.liked}</span></button>
      <a href="${
        review.shareLinks
      }" target="_blank" class="btn_outline dropdown-btn">Share <img class="ml-10" src="${shareIcon}" alt="S" /></a>
    </div>
  </div>`;

    // --- Photo Gallery Click Handlers ---
    if (Array.isArray(review.images) && review.images.length > 0) {
      const gallery = reviewEl.querySelector(".review-gallery");
      if (gallery) {
        gallery.addEventListener("click", (e) => {
          let target = e.target;
          if (target.classList.contains("review-thumb")) {
            let idx = parseInt(target.getAttribute("data-idx"));
            if (isNaN(idx)) idx = 0;
            openPhotoGallery(review.images, idx);
          }
        });
      }
    }

    // Add like button functionality
    const likeButton = reviewEl.querySelector(".like-btn");
    const likeCount = likeButton.querySelector("span");

    likeButton.addEventListener("click", () => {
      // Toggle the active state
      const isActive = likeButton.classList.toggle("active");

      // Update the like count
      let currentCount = parseInt(likeCount.textContent) || 0;
      currentCount = isActive ? currentCount + 1 : currentCount - 1;

      // Show count only if it's greater than 0
      if (currentCount > 0) {
        likeCount.textContent = currentCount;
        likeCount.classList.add("ml-10");
      } else {
        likeCount.textContent = "";
        likeCount.classList.remove("ml-10");
      }
    });

    if (isLong) {
      const toggleButton = reviewEl.querySelector(".read-more");
      const arrowIcon = toggleButton.querySelector(".angle-icon");
      arrowIcon.style.display = "inline-block";
      toggleButton.addEventListener("click", (event) => {
        event.preventDefault();
        const commentEl = reviewEl.querySelector(".rv-comment");
        if (toggleButton.innerText.includes("Read More")) {
          commentEl.innerText = review.comment;
          toggleButton.innerHTML = "Read less";
          toggleButton.appendChild(arrowIcon);
          arrowIcon.style.transform = "rotate(180deg)"; // Rotate arrow down for "Show less"
        } else {
          commentEl.innerText = text;
          toggleButton.innerHTML = "Read More";
          toggleButton.appendChild(arrowIcon);
          arrowIcon.style.transform = "rotate(0deg)"; // Reset rotation for "Show more"
        }
      });
    }

    return reviewEl;
  }

  //   calcualte average rating
  calculateRatingStats() {
    const totalReviews = this.reviews.length;
    if (totalReviews === 0) {
      return {
        avgRating: "0",
        ratingCounts: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
        totalReviews: 0,
      };
    }

    let totalRating = 0;
    const ratingCounts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

    this.reviews.forEach((review) => {
      totalRating += review.rating;
      ratingCounts[review.rating] += 1;
    });

    const avgRating = (totalRating / totalReviews).toFixed(1); // Calculate average rating

    return { avgRating, ratingCounts, totalReviews };
  }

  renderRatingPageStats() {
    // Calculate stats
    const { avgRating, ratingCounts, totalReviews } =
      this.calculateRatingStats();

    const reviewsLastYearCount = getReviewsLastYear(this.reviews);

    // Generate rating bars
    const barsHtml = Object.entries(ratingCounts)
      .sort((a, b) => b[0] - a[0]) // Sort by star level descending
      .map(([star, count]) => {
        const percentage = ((count / totalReviews) * 100).toFixed(1);
        return `
          <div class="rating-bar">
            <span class="one">${star} <img src="${starGrayIcon}" alt="Star" /></span>
            <div class="bar">
              <div class="fill" style="width: ${percentage}%"></div>
            </div>
            <span class="two">${count}</span>
          </div>
        `;
      })
      .join("");

    // Combine the full HTML
    const summaryHtml = `
      <div class="rt-stars-value">
         <div class="rt-stars">
            <span><img src="${starFilled2}" alt="*" /></span>
            <span><img src="${starFilled2}" alt="*" /></span>
            <span><img src="${starFilled2}" alt="*" /></span>
            <span><img src="${starFilled2}" alt="*" /></span>
            <span><img src="${starFilled2}" alt="*" /></span>
          </div>
        <span class="rt-value"><strong>${avgRating}</strong>/5</span>
      </div>
      <div class="rt-bar-wrap">
        ${barsHtml}
      </div>
      <p class="note">
        <strong>${reviewsLastYearCount}</strong> ratings over the past year
      </p>
    `;

    // Insert into a target container
    const avgRtDisplay = document.getElementById("avg-rt-display");
    if (avgRtDisplay) {
      avgRtDisplay.innerHTML = summaryHtml;
    } else {
      console.warn("No container found for rating summary.");
    }
  }

  getInitials(username) {
    const nameParts = username.trim().split(" ");
    if (nameParts.length === 1) {
      return nameParts[0][0].toUpperCase(); // Single name, e.g., "D"
    } else {
      const firstInitial = nameParts[0][0].toUpperCase();
      const lastInitial = nameParts[nameParts.length - 1][0].toUpperCase();
      return `${firstInitial}${lastInitial}`; // e.g., "AM"
    }
  }
}
